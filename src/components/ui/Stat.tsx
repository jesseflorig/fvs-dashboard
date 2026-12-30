import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

interface Reading {
  label: string
  value: string
  warning?: boolean
}

interface StatProps {
  icon: IconName
  label: string
  value: string
  warning?: boolean
  /** Shown at the right of the value. */
  detail?: ReactNode
}

function StatFrame({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl glass px-4 py-3">
      <div className="flex items-center gap-1.5 text-sm text-gray-300">
        <Icon name={icon} className="size-4" />
        {label}
      </div>
      {children}
    </div>
  )
}

function WarningIcon({ className }: { className: string }) {
  return (
    <span className="text-warning-400">
      <Icon name="alert" className={className} />
      <span className="sr-only">Warning</span>
    </span>
  )
}

export function Stat({ icon, label, value, warning = false, detail }: StatProps) {
  return (
    <StatFrame icon={icon} label={label}>
      <div className={`mt-1 flex items-center gap-x-2 text-xl font-semibold text-white ${detail ? 'flex-wrap' : ''}`}>
        {warning && <WarningIcon className="size-5" />}
        {value}
        {detail && <span className="ml-auto">{detail}</span>}
      </div>
    </StatFrame>
  )
}

/** One card for a few related values, each on its own line. */
export function StatGroup({ icon, label, readings }: { icon: IconName; label: string; readings: Reading[] }) {
  return (
    <StatFrame icon={icon} label={label}>
      <dl className="mt-1 space-y-0.5 leading-5">
        {readings.map(reading => (
          <div key={reading.label} className="flex flex-wrap items-center justify-between gap-x-1">
            <dt className="text-sm text-gray-300">{reading.label}</dt>
            <dd className="flex items-center gap-0.5 whitespace-nowrap font-semibold text-white">
              {reading.warning && <WarningIcon className="size-4" />}
              {reading.value}
            </dd>
          </div>
        ))}
      </dl>
    </StatFrame>
  )
}
