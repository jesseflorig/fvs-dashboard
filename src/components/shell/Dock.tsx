import { Icon, type IconName } from '../ui/Icon'

export type ViewId = 'van' | 'homelab' | 'cameras' | 'map'

const ITEMS: { id: ViewId; label: string; icon: IconName; color: string }[] = [
  { id: 'van', label: 'Fleet 1', icon: 'van', color: 'bg-primary-600' },
  { id: 'homelab', label: 'Vanlab', icon: 'server', color: 'bg-success-700' },
  { id: 'cameras', label: 'Cameras', icon: 'camera', color: 'bg-error-700' },
  { id: 'map', label: 'Map', icon: 'map', color: 'bg-gray-600' },
]

export function Dock({ active }: { active: ViewId }) {
  return (
    <nav
      aria-label="Views"
      className="order-last flex shrink-0 justify-center gap-6 bg-black px-3 py-3 landscape:order-first landscape:flex-col landscape:justify-start landscape:gap-4 landscape:py-6"
    >
      {ITEMS.map(({ id, label, icon, color }) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={active === id ? 'page' : undefined}
          className={`flex w-20 flex-col items-center gap-1 rounded-2xl py-2 text-xs font-medium ${
            active === id ? 'bg-gray-800 text-white' : 'text-gray-400 hover:text-white'
          }`}
        >
          <span className={`flex size-14 items-center justify-center rounded-2xl text-white ${color}`}>
            <Icon name={icon} className="size-8" />
          </span>
          {label}
        </a>
      ))}
    </nav>
  )
}
