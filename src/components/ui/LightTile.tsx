import type { Light } from '../../types/controls'
import { Icon } from './Icon'

interface LightTileProps {
  light: Light
  onToggle: () => void
  onBrightness: (value: number) => void
}

/**
 * A round glow that grows and strengthens with brightness. It stays visible at 1%, and dim
 * enough at 100% for white text.
 */
function glow(brightness: number): string {
  const level = brightness / 100
  const opacity = 0.2 + 0.35 * level
  const radius = 30 + 70 * level
  return `radial-gradient(circle, rgb(253 176 34 / ${opacity}), transparent ${radius}%)` // warning-400
}

export function LightTile({ light, onToggle, onBrightness }: LightTileProps) {
  const { zone, name, on, brightness } = light
  return (
    <div
      className="rounded-2xl glass-tile p-4 text-white"
      style={on ? { backgroundImage: glow(brightness) } : undefined}
    >
      <button
        type="button"
        aria-pressed={on}
        aria-label={`${zone} light`}
        onClick={onToggle}
        className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-left"
      >
        <Icon name="bulb" className={`size-7 ${on ? 'text-warning-300' : ''}`} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{zone}</span>
          {name !== zone && (
            <span className={`block truncate text-sm ${on ? 'text-white' : 'text-gray-300'}`}>{name}</span>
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
        className="mt-1 h-11 w-full cursor-pointer accent-white disabled:cursor-default disabled:opacity-30"
      />
    </div>
  )
}
