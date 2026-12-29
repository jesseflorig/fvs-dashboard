import type { NavPosition } from '../../types/settings'
import { Icon, type IconName } from '../ui/Icon'

export type ViewId = 'van' | 'homelab' | 'cameras' | 'map' | 'settings'

const ITEMS: { id: ViewId; label: string; icon: IconName; color: string }[] = [
  { id: 'van', label: 'Fleet 1', icon: 'van', color: 'bg-primary-600 text-white' },
  { id: 'homelab', label: 'Vanlab', icon: 'server', color: 'bg-success-700 text-white' },
  { id: 'cameras', label: 'Cameras', icon: 'camera', color: 'bg-error-700 text-white' },
  { id: 'map', label: 'Map', icon: 'map', color: 'bg-warning-300 text-gray-900' },
  { id: 'settings', label: 'Settings', icon: 'settings', color: 'bg-gray-600 text-white' },
]

export function Dock({ active, position }: { active: ViewId; position: NavPosition }) {
  const vertical = position === 'left' || position === 'right'

  return (
    <nav
      aria-label="Views"
      className={`flex shrink-0 bg-black/60 px-3 ${
        vertical ? 'flex-col gap-4 overflow-y-auto py-6' : 'justify-center gap-2 py-3 sm:gap-6'
      }`}
    >
      {ITEMS.map(({ id, label, icon, color }) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={active === id ? 'page' : undefined}
          className={`flex w-20 flex-col items-center gap-1 rounded-2xl py-2 text-xs font-medium ${
            vertical ? 'shrink-0' : 'min-w-0'
          } ${
            active === id ? 'bg-gray-800 text-white' : 'text-gray-400 hover:text-white'
          }`}
        >
          <span className={`flex size-14 items-center justify-center rounded-2xl ${color}`}>
            <Icon name={icon} className="size-8" />
          </span>
          {label}
        </a>
      ))}
    </nav>
  )
}
