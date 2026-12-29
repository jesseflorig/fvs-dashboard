import type { Light } from '../../types/controls'
import { Icon } from './Icon'

interface LightTileProps {
  light: Light
  onToggle: () => void
  onBrightness: (value: number) => void
}

export function LightTile({ light, onToggle, onBrightness }: LightTileProps) {
  const { zone, name, on, brightness } = light
  return (
    <div className={`rounded-2xl p-4 ${on ? 'bg-warning-100 text-gray-900' : 'bg-gray-800 text-white'}`}>
      <button
        type="button"
        aria-pressed={on}
        aria-label={`${zone} light`}
        onClick={onToggle}
        className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-left"
      >
        <Icon name="bulb" className="size-7" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{zone}</span>
          {name !== zone && (
            <span className={`block truncate text-sm ${on ? 'text-gray-700' : 'text-gray-400'}`}>{name}</span>
          )}
        </span>
        <span className="text-sm font-medium tabular-nums">{on ? `${brightness}%` : 'Off'}</span>
      </button>
      <input
        type="range"
        min={1}
        max={100}
        value={brightness}
        disabled={!on}
        aria-label={`${zone} brightness`}
        onChange={event => onBrightness(Number(event.target.value))}
        className="mt-1 h-11 w-full cursor-pointer accent-gray-900 disabled:cursor-default disabled:opacity-30"
      />
    </div>
  )
}
