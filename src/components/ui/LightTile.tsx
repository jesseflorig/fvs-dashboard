import type { Light } from '../../types/controls'
import { Icon } from './Icon'

interface LightTileProps {
  light: Light
  onToggle: () => void
  onBrightness: (value: number) => void
}

const DARK_TEXT_FROM = 80 // percent

/**
 * A round glow that grows and strengthens with brightness, up to a solid card at 100%.
 * It is nearly even across the card when the text turns dark, so all the text stays readable.
 */
function glow(brightness: number): string {
  let center: number
  let edge: number
  let radius = 100
  if (brightness < DARK_TEXT_FROM) {
    const progress = brightness / DARK_TEXT_FROM
    center = 0.2 + 0.38 * progress
    edge = 0.5 * progress ** 3
    radius = 30 + 70 * progress
  } else {
    const progress = (brightness - DARK_TEXT_FROM) / (100 - DARK_TEXT_FROM)
    center = 0.58 + 0.42 * progress
    edge = 0.5 + 0.5 * progress
  }
  const color = (opacity: number) => `rgb(253 176 34 / ${opacity})` // warning-400
  return `radial-gradient(circle, ${color(center)}, ${color(edge)} ${radius}%)`
}

export function LightTile({ light, onToggle, onBrightness }: LightTileProps) {
  const { zone, name, on, brightness } = light
  const darkText = on && brightness >= DARK_TEXT_FROM
  return (
    <div
      className={`rounded-2xl glass-tile p-4 ${darkText ? 'text-gray-950' : 'text-white'}`}
      style={on ? { backgroundImage: glow(brightness) } : undefined}
    >
      <button
        type="button"
        aria-pressed={on}
        aria-label={`${zone} light`}
        onClick={onToggle}
        className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-left"
      >
        <Icon name="bulb" className={`size-7 ${on && !darkText ? 'text-warning-300' : ''}`} />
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
        className={`mt-1 h-11 w-full cursor-pointer disabled:cursor-default disabled:opacity-30 ${
          darkText ? 'accent-gray-950' : 'accent-white'
        }`}
      />
    </div>
  )
}
