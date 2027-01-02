import type { ComputerStatus, HomelabSnapshot, PrometheusResponse, PrometheusSample, ResourceUsage } from '../src/types/homelab'

const TIMEOUT_MS = 8000
const SHARE_MS = 15_000 // dashboards ask every 30 seconds

// Node names come from node_uname_info because node-exporter labels only carry addresses.
const NAMED = '* on (instance) group_left (nodename) node_uname_info'

const QUERIES = {
  ready: 'kube_node_status_condition{condition="Ready",status="true"}',
  cpu: `(1 - avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m]))) ${NAMED}`,
  // The firewall runs FreeBSD, which has no MemAvailable. Free plus inactive is its equivalent.
  memory: `(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes or (node_memory_free_bytes + node_memory_inactive_bytes) / node_memory_size_bytes)) ${NAMED}`,
  disk: `(1 - min by (instance) (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})) ${NAMED}`,
  // The firing alerts. The value of each one is the time it started, in seconds.
  alerts: 'ALERTS_FOR_STATE and ignoring (alertstate) ALERTS{alertstate="firing"}',
  edge: 'up{job="edge-node-exporter"}',
  frigate: 'up{job="nvr-node-exporter"}',
  firewallExporter: 'up{job="opnsense-exporter"}',
  // How many devices the firewall currently sees, or no sample when it sees none. Only the
  // count is needed, not the list. opnsense_up is not used because it
  // reads 0 whenever any endpoint fails, including the VPN features this firewall lacks.
  firewallDevices: 'count(opnsense_arp_table_entries{expired="false"})',
} as const

export type HomelabResults = Record<keyof typeof QUERIES, PrometheusSample[]>

function valueFor(samples: PrometheusSample[], label: string, name: string): number | null {
  const sample = samples.find(s => s.metric[label] === name)
  if (!sample) return null
  const value = Number(sample.value[1])
  return Number.isFinite(value) ? value : null
}

function usageFor({ cpu, memory, disk }: HomelabResults, hostname: string): ResourceUsage {
  return {
    cpu: valueFor(cpu, 'nodename', hostname),
    memory: valueFor(memory, 'nodename', hostname),
    disk: valueFor(disk, 'nodename', hostname),
  }
}

function computerStatuses(results: HomelabResults): ComputerStatus[] {
  const { edge, frigate, firewallExporter, firewallDevices } = results
  const isUp = (samples: PrometheusSample[]) => (samples.length === 0 ? null : samples[0].value[1] === '1')
  // The exporter runs in the cluster, so it can be up while the firewall does not answer it.
  const firewall = isUp(firewallExporter) ? firewallDevices.length > 0 : null

  return [
    { name: 'opnsense', online: firewall, ...usageFor(results, 'opnsense') },
    { name: 'edge', online: isUp(edge), ...usageFor(results, 'edge') },
    { name: 'nvr', online: isUp(frigate), ...usageFor(results, 'nvr') },
  ]
}

export function buildSnapshot(results: HomelabResults, fetchedAt: number): HomelabSnapshot {
  // An empty node list means the metrics are missing, not that the cluster is fine.
  if (results.ready.length === 0) throw new Error('Prometheus returned no node data')

  return {
    computers: computerStatuses(results),
    nodes: results.ready
      .map(({ metric, value }) => ({
        name: metric.node,
        ready: value[1] === '1',
        ...usageFor(results, metric.node),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
    alerts: results.alerts
      .filter(({ metric }) => metric.alertname !== 'Watchdog')
      .map(({ metric, value }) => ({
        name: metric.alertname,
        severity: metric.severity ?? 'unknown',
        target: metric.node ?? metric.instance ?? metric.namespace ?? null,
        startedAt: Number(value[1]) * 1000,
      })),
    watchdogFiring: results.alerts.some(({ metric }) => metric.alertname === 'Watchdog'),
    fetchedAt,
  }
}

interface Connection {
  url: string
  fetch?: typeof fetch
  now?: () => number
}

/** Cluster status from Prometheus. Runs only the queries above, and shares each answer between viewers. */
export function createPrometheus({ url, fetch = globalThis.fetch, now = Date.now }: Connection) {
  let latest: HomelabSnapshot | null = null
  let pending: Promise<HomelabSnapshot> | null = null

  async function query(promql: string): Promise<PrometheusSample[]> {
    const response = await fetch(`${url}/api/v1/query?query=${encodeURIComponent(promql)}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`Prometheus returned HTTP ${response.status}`)
    const body = (await response.json()) as PrometheusResponse
    if (body.status !== 'success' || !body.data) {
      throw new Error(body.error ?? 'Prometheus query failed')
    }
    return body.data.result
  }

  async function read(): Promise<HomelabSnapshot> {
    const names = Object.keys(QUERIES) as (keyof typeof QUERIES)[]
    const samples = await Promise.all(names.map(name => query(QUERIES[name])))
    const results = Object.fromEntries(names.map((name, i) => [name, samples[i]])) as HomelabResults
    latest = buildSnapshot(results, now())
    return latest
  }

  return {
    /** Fails when Prometheus does, instead of passing off an old answer as current. */
    getSnapshot(): Promise<HomelabSnapshot> {
      if (latest && now() - latest.fetchedAt < SHARE_MS) return Promise.resolve(latest)
      pending ??= read().finally(() => { pending = null })
      return pending
    },
  }
}
