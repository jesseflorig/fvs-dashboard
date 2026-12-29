import type { Light } from '../../types/controls'
import { Icon } from './Icon'

interface LightTileProps {
  light: Light
  nightMode: boolean
  onToggle: () => void
  onBrightness: (value: number) => void
}

/**
 * A round glow that grows and strengthens with brightness, up to three quarters of the card
 * at 100%. It stops at half opacity, because white text is hard to read on a stronger color.
 * Its position is the center of the bulb icon: the card padding plus half the icon and row.
 */
function glow(brightness: number, nightMode: boolean): string {
  const level = brightness / 100
  const color = nightMode ? '240 68 56' : '254 200 75' // error-500 or warning-300
  const center = `rgb(${color} / ${0.15 + 0.35 * level})`
  return `radial-gradient(circle at 1.875rem 2.375rem, ${center}, transparent ${15 + 60 * level}%)`
}

export function LightTile({ light, nightMode, onToggle, onBrightness }: LightTileProps) {
  const { zone, name, on, brightness } = light
  const bulbColor = nightMode ? 'text-error-200' : 'text-warning-100'
  return (
    <div
      className="rounded-2xl glass-tile p-4 text-white"
      style={on ? { backgroundImage: glow(brightness, nightMode) } : undefined}
    >
      <button
        type="button"
        aria-pressed={on}
        aria-label={`${zone} light`}
        onClick={onToggle}
        className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-left"
      >
        <Icon name="bulb" className={`size-7 ${on ? bulbColor : ''}`} />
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
