import type { NavPosition } from '../../types/settings'
import { Icon, type IconName } from '../ui/Icon'

export type ViewId = 'van' | 'homelab' | 'cameras' | 'map' | 'settings'

const ITEMS: { id: ViewId; label: string; icon: IconName; color: string }[] = [
  { id: 'van', label: 'Fleet 1', icon: 'van', color: 'bg-primary-600 text-white' },
  { id: 'cameras', label: 'Cameras', icon: 'camera', color: 'bg-error-700 text-white' },
  { id: 'map', label: 'Map', icon: 'map', color: 'bg-warning-300 text-gray-900' },
  { id: 'homelab', label: 'Vanlab', icon: 'server', color: 'bg-success-700 text-white' },
  { id: 'settings', label: 'Settings', icon: 'settings', color: 'bg-gray-600 text-white' },
]

export function Dock({ active, position }: { active: ViewId; position: NavPosition }) {
  const vertical = position === 'left' || position === 'right'

  return (
    <nav
      aria-label="Views"
      className={`m-3 flex shrink-0 self-center rounded-[2rem] glass p-2 ${
        vertical ? 'max-h-[calc(100%-1.5rem)] flex-col gap-2 overflow-y-auto short:my-1.5 short:max-h-[calc(100%-0.75rem)] short:gap-0.5 short:p-1.5' : 'max-w-[calc(100%-1.5rem)] gap-2 sm:gap-4'
      }`}
    >
      {ITEMS.map(({ id, label, icon, color }) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={active === id ? 'page' : undefined}
          className={`flex w-20 flex-col items-center gap-1 rounded-3xl py-2 text-xs font-medium ${
            vertical ? 'shrink-0 short:gap-0.5 short:py-1' : 'min-w-0'
          } ${
            active === id ? 'glass-tile text-white' : 'text-gray-300 hover:text-white'
          }`}
        >
          <span className={`flex size-14 items-center justify-center rounded-2xl ${vertical ? 'short:size-10 short:rounded-xl' : ''} ${color}`}>
            <Icon name={icon} className={`size-8 ${vertical ? 'short:size-6' : ''}`} />
          </span>
          {label}
        </a>
      ))}
    </nav>
  )
}
