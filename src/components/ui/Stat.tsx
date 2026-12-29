import { Icon, type IconName } from './Icon'

interface StatProps {
  icon: IconName
  label: string
  value: string
  warning?: boolean
}

export function Stat({ icon, label, value, warning = false }: StatProps) {
  return (
    <div className="rounded-2xl glass px-4 py-3">
      <div className="flex items-center gap-1.5 text-sm text-gray-300">
        <Icon name={icon} className="size-4" />
        {label}
      </div>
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
