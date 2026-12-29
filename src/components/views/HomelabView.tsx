import { useEffect, useState } from 'react'
import type { ComputerStatus, HomelabSnapshot, NodeStatus, ResourceUsage } from '../../types/homelab'
import { SERVICE_LINKS } from '../../data/service-links'
import { homelabService } from '../../services/homelabService'
import { Card } from '../ui/Card'
import { Icon } from '../ui/Icon'
import { Meter } from '../ui/Meter'
import { StatusLabel } from '../ui/StatusLabel'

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

/** The time, with the date added when it was not today. */
function formatStart(startedAt: number): string {
  const start = new Date(startedAt)
  const time: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' }
  return start.toDateString() === new Date().toDateString()
    ? start.toLocaleTimeString([], time)
    : start.toLocaleString([], { month: 'short', day: 'numeric', ...time })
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
    <div className="space-y-3 rounded-2xl glass-tile p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold uppercase text-white">{name}</h3>
        <StatusLabel tone={online === null ? 'warning' : online ? 'good' : 'bad'}>
          {online === null ? 'No data' : online ? 'Online' : 'Offline'}
        </StatusLabel>
      </div>
      <UsageMeters {...computer} />
    </div>
  )
}

function NodeCard({ node }: { node: NodeStatus }) {
  return (
    <div className="space-y-3 rounded-2xl glass-tile p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold uppercase text-white">{node.name}</h3>
        <StatusLabel tone={node.ready ? 'good' : 'bad'}>{node.ready ? 'Online' : 'Not ready'}</StatusLabel>
      </div>
      <UsageMeters {...node} />
    </div>
  )
}

function ClusterStatus({ snapshot }: { snapshot: HomelabSnapshot }) {
  const { computers, nodes, alerts, watchdogFiring } = snapshot

  return (
    <>
      {(alerts.length > 0 || !watchdogFiring) && (
        <Card
          title="Needs attention"
          icon={<Icon name="yield" className="size-5 text-warning-300" />}
          className="[--glass-tint:linear-gradient(to_bottom,rgb(253_176_34/0.45),transparent)] [&_h2]:uppercase" // warning-400
        >
          {/* The left padding lines the text up with the title, past its icon. */}
          <ul className="space-y-2 pb-2 pl-7.5 pr-2 pt-1 text-white">
            {!watchdogFiring && <li>Alerting may be down: the Watchdog test alert is not firing.</li>}
            {alerts.map((alert, index) => (
              <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span>
                  {alert.name} ({alert.severity})
                  {alert.target && ` on ${alert.target}`}
                </span>
                <time dateTime={new Date(alert.startedAt).toISOString()} className="text-sm text-gray-300">
                  Since {formatStart(alert.startedAt)}
                </time>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title="Infrastructure">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {computers.map(computer => <ComputerCard key={computer.name} computer={computer} />)}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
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
      {!snapshot && !error && <p className="py-10 text-center text-gray-300">Loading cluster status…</p>}
      <Card title="Services">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {SERVICE_LINKS.map(({ name, purpose, url, brandColor, glowPercent = 35 }) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noreferrer"
              style={{
                backgroundImage: `linear-gradient(to left, color-mix(in srgb, ${brandColor} ${glowPercent}%, transparent), transparent 65%)`,
              }}
              className="rounded-2xl glass-tile p-4 hover:bg-white/15"
            >
              <span className="block font-semibold text-white">{name}</span>
              <span className="text-sm text-gray-300">{purpose}</span>
            </a>
          ))}
        </div>
      </Card>
    </div>
  )
}
