import type { Light } from '../../types/controls'
import { Icon } from './Icon'

interface LightTileProps {
  light: Light
  onToggle: () => void
  onBrightness: (value: number) => void
}

/**
 * A round glow that grows and strengthens with brightness, up to three quarters of the card
 * at 100%. It stops at half opacity, because white text is hard to read on a stronger yellow.
 * Its position is the center of the bulb icon: the card padding plus half the icon and row.
 */
function glow(brightness: number): string {
  const level = brightness / 100
  const center = `rgb(254 200 75 / ${0.15 + 0.35 * level})` // warning-300
  return `radial-gradient(circle at 1.875rem 2.375rem, ${center}, transparent ${15 + 60 * level}%)`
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
        <Icon name="bulb" className={`size-7 ${on ? 'text-warning-100' : ''}`} />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{zone}</span>
          {name !== zone && (
            <span className={`block truncate text-sm ${on ? '' : 'text-gray-300'}`}>{name}</span>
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
