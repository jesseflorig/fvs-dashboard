import { useEffect, useState } from 'react'
import type { HomelabSnapshot, NodeStatus } from '../../types/homelab'
import { SERVICE_LINKS } from '../../data/service-links'
import { homelabService } from '../../services/homelabService'
import { Card } from '../ui/Card'
import { Icon } from '../ui/Icon'
import { Meter } from '../ui/Meter'
import { Stat } from '../ui/Stat'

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

function NodeCard({ node }: { node: NodeStatus }) {
  return (
    <div className="space-y-3 rounded-2xl bg-gray-800 p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-white">{node.name}</h3>
        <span className={`flex items-center gap-1 text-sm ${node.ready ? 'text-success-400' : 'text-error-400'}`}>
          <Icon name={node.ready ? 'check' : 'alert'} className="size-4" />
          {node.ready ? 'Ready' : 'Not ready'}
        </span>
      </div>
      <Meter label="CPU" value={node.cpu} />
      <Meter label="Memory" value={node.memory} />
      <Meter label="Disk" value={node.disk} />
    </div>
  )
}

function ClusterStatus({ snapshot }: { snapshot: HomelabSnapshot }) {
  const { nodes, alerts, watchdogFiring, volumesHealthy, volumesUnhealthy, targetsUp, targetsTotal } = snapshot
  const ready = nodes.filter(node => node.ready).length
  const hasVolumes = volumesHealthy + volumesUnhealthy > 0

  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat label="Nodes ready" value={`${ready} of ${nodes.length}`} warning={ready < nodes.length} />
        <Stat label="Alerts firing" value={String(alerts.length)} warning={alerts.length > 0} />
        <Stat label="Storage volumes"
          value={!hasVolumes ? 'No data' : volumesUnhealthy > 0 ? `${volumesUnhealthy} unhealthy` : `${volumesHealthy} healthy`}
          warning={!hasVolumes || volumesUnhealthy > 0} />
        <Stat label="Monitored targets up" value={targetsTotal === 0 ? 'No data' : `${targetsUp} of ${targetsTotal}`}
          warning={targetsTotal === 0 || targetsUp < targetsTotal} />
      </div>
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
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
