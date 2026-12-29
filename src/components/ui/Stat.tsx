import { Icon } from './Icon'

interface StatProps {
  label: string
  value: string
  warning?: boolean
}

export function Stat({ label, value, warning = false }: StatProps) {
  return (
    <div className="rounded-2xl bg-gray-900 px-4 py-3">
      <div className="text-sm text-gray-400">{label}</div>
      <div className="mt-1 flex items-center gap-2 text-xl font-semibold text-white">
        {warning && (
          <span className="text-warning-400">
            <Icon name="alert" className="size-5" />
            <span className="sr-only">Warning</span>
          </span>
        )}
        {value}
      </div>
    </div>
  )
}
