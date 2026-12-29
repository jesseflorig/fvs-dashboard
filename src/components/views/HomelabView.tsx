import { useEffect, useState } from 'react'
import type { ComputerStatus, HomelabSnapshot, NodeStatus, ResourceUsage } from '../../types/homelab'
import { SERVICE_LINKS } from '../../data/service-links'
import { homelabService } from '../../services/homelabService'
import { Card } from '../ui/Card'
import { Icon } from '../ui/Icon'
import { Meter } from '../ui/Meter'

const REFRESH_MS = 30_000

function useHomelab() {
  const [snapshot, setSnapshot] = useState<HomelabSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout>

    async function refresh() {
      try {
        const next = await homelabService.getSnapshot()
        if (!active) return
        setSnapshot(next)
        setError(null)
      } catch (cause) {
        if (!active) return
        setError(cause instanceof Error ? cause.message : String(cause))
      }
      timer = setTimeout(refresh, REFRESH_MS)
    }

    refresh()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [])

  return { snapshot, error }
}

function StatusLabel({ ok, children }: { ok: boolean | null; children: string }) {
  const color = ok === null ? 'text-warning-400' : ok ? 'text-success-400' : 'text-error-400'
  return (
    <span className={`flex shrink-0 items-center gap-1 text-sm ${color}`}>
      <Icon name={ok ? 'check' : 'alert'} className="size-4" />
      {children}
    </span>
  )
}

function UsageMeters({ cpu, memory, disk }: ResourceUsage) {
  return (
    <>
      <Meter label="CPU" value={cpu} />
      <Meter label="Memory" value={memory} />
      <Meter label="Disk" value={disk} />
    </>
  )
}

function ComputerCard({ computer }: { computer: ComputerStatus }) {
  const { name, online } = computer
  return (
    <div className="space-y-3 rounded-2xl bg-gray-800 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold uppercase text-white">{name}</h3>
        <StatusLabel ok={online}>{online === null ? 'No data' : online ? 'Online' : 'Offline'}</StatusLabel>
      </div>
      <UsageMeters {...computer} />
    </div>
  )
}

function NodeCard({ node }: { node: NodeStatus }) {
  return (
    <div className="space-y-3 rounded-2xl bg-gray-800 p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold uppercase text-white">{node.name}</h3>
        <StatusLabel ok={node.ready}>{node.ready ? 'Ready' : 'Not ready'}</StatusLabel>
      </div>
      <UsageMeters {...node} />
    </div>
  )
}

function ClusterStatus({ snapshot }: { snapshot: HomelabSnapshot }) {
  const { computers, nodes, alerts, watchdogFiring } = snapshot

  return (
    <>
      <Card title="Infrastructure">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {computers.map(computer => <ComputerCard key={computer.name} computer={computer} />)}
        </div>
      </Card>
      {(alerts.length > 0 || !watchdogFiring) && (
        <Card title="Needs attention">
          <ul className="space-y-2 text-gray-200">
            {!watchdogFiring && <li>Alerting may be down: the Watchdog test alert is not firing.</li>}
            {alerts.map((alert, index) => (
              <li key={index}>
                <span className="font-medium text-white">{alert.name}</span> ({alert.severity})
                {alert.target && ` on ${alert.target}`}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title="Nodes">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {nodes.map(node => <NodeCard key={node.name} node={node} />)}
        </div>
      </Card>
    </>
  )
}

export function HomelabView() {
  const { snapshot, error } = useHomelab()
  const updated = snapshot && new Date(snapshot.fetchedAt).toLocaleTimeString()

  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="flex items-center gap-3 rounded-2xl bg-error-950 px-4 py-3 text-error-100">
          <Icon name="alert" />
          <span>
            Can’t get cluster status from Prometheus ({error}). Retrying every 30 seconds.
            {updated && ` Showing data from ${updated}.`}
          </span>
        </p>
      )}
      {snapshot && <ClusterStatus snapshot={snapshot} />}
      {!snapshot && !error && <p className="py-10 text-center text-gray-400">Loading cluster status…</p>}
      <Card title="Services">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {SERVICE_LINKS.map(({ name, purpose, url }) => (
            <a key={url} href={url} target="_blank" rel="noreferrer" className="rounded-2xl bg-gray-800 p-4 hover:bg-gray-700">
              <span className="block font-semibold text-white">{name}</span>
              <span className="text-sm text-gray-400">{purpose}</span>
            </a>
          ))}
        </div>
      </Card>
    </div>
  )
}
