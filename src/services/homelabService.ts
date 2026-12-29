import type { HomelabSnapshot, PrometheusResponse, PrometheusSample } from '../types/homelab'

const PROMETHEUS_URL = 'https://prometheus.fleet1.lan'
const TIMEOUT_MS = 8000

// Node names come from node_uname_info because node-exporter labels only carry addresses.
const NAMED = '* on (instance) group_left (nodename) node_uname_info'

const QUERIES = {
  ready: 'kube_node_status_condition{condition="Ready",status="true"}',
  cpu: `(1 - avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m]))) ${NAMED}`,
  memory: `(1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes) ${NAMED}`,
  disk: `(1 - min by (instance) (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})) ${NAMED}`,
  alerts: 'ALERTS{alertstate="firing"}',
  volumes: 'count by (state) (longhorn_volume_robustness == 1)',
  targets: 'count by (state) (label_replace(up == 1, "state", "up", "", "") or label_replace(up == 0, "state", "down", "", ""))',
} as const

export type HomelabResults = Record<keyof typeof QUERIES, PrometheusSample[]>

function valueFor(samples: PrometheusSample[], label: string, name: string): number | null {
  const sample = samples.find(s => s.metric[label] === name)
  if (!sample) return null
  const value = Number(sample.value[1])
  return Number.isFinite(value) ? value : null
}

export function buildSnapshot(results: HomelabResults, fetchedAt: number): HomelabSnapshot {
  // An empty node list means the metrics are missing, not that the cluster is fine.
  if (results.ready.length === 0) throw new Error('Prometheus returned no node data')

  const up = valueFor(results.targets, 'state', 'up') ?? 0
  const down = valueFor(results.targets, 'state', 'down') ?? 0
  const volumes = (state: string) => valueFor(results.volumes, 'state', state) ?? 0

  return {
    nodes: results.ready
      .map(({ metric, value }) => ({
        name: metric.node,
        ready: value[1] === '1',
        cpu: valueFor(results.cpu, 'nodename', metric.node),
        memory: valueFor(results.memory, 'nodename', metric.node),
        disk: valueFor(results.disk, 'nodename', metric.node),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
    alerts: results.alerts
      .filter(({ metric }) => metric.alertname !== 'Watchdog')
      .map(({ metric }) => ({
        name: metric.alertname,
        severity: metric.severity ?? 'unknown',
        target: metric.node ?? metric.instance ?? metric.namespace ?? null,
      })),
    watchdogFiring: results.alerts.some(({ metric }) => metric.alertname === 'Watchdog'),
    volumesHealthy: volumes('healthy'),
    // Detached volumes report "unknown", which is normal, so they are not counted.
    volumesUnhealthy: volumes('degraded') + volumes('faulted'),
    targetsUp: up,
    targetsTotal: up + down,
    fetchedAt,
  }
}

async function query(promql: string): Promise<PrometheusSample[]> {
  const url = `${PROMETHEUS_URL}/api/v1/query?query=${encodeURIComponent(promql)}`
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`Prometheus returned HTTP ${response.status}`)
  const body = (await response.json()) as PrometheusResponse
  if (body.status !== 'success' || !body.data) {
    throw new Error(body.error ?? 'Prometheus query failed')
  }
  return body.data.result
}

export const homelabService = {
  async getSnapshot(): Promise<HomelabSnapshot> {
    const names = Object.keys(QUERIES) as (keyof typeof QUERIES)[]
    const samples = await Promise.all(names.map(name => query(QUERIES[name])))
    const results = Object.fromEntries(names.map((name, i) => [name, samples[i]])) as HomelabResults
    return buildSnapshot(results, Date.now())
  },
}
