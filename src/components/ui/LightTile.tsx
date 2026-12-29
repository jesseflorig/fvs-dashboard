import type { Light, LightTone } from '../../types/controls'
import { Icon } from './Icon'
import { SegmentedControl } from './SegmentedControl'

const TONES: { id: LightTone; label: string }[] = [
  { id: 'cool', label: 'Cool' },
  { id: 'natural', label: 'Natural' },
  { id: 'warm', label: 'Warm' },
]

// Paler colors get less strength at full brightness, so white text stays readable.
const LOOKS: Record<LightTone | 'night', { color: string; strength: number; bulb: string }> = {
  cool: { color: '124 212 253', strength: 0.3, bulb: 'text-primary-100' }, // blue-light-300
  natural: { color: '255 250 235', strength: 0.2, bulb: 'text-white' }, // warning-25
  warm: { color: '254 200 75', strength: 0.35, bulb: 'text-warning-100' }, // warning-300
  night: { color: '240 68 56', strength: 0.35, bulb: 'text-error-200' }, // error-500
}

interface LightTileProps {
  light: Light
  nightMode: boolean
  onToggle: () => void
  onBrightness: (value: number) => void
  onTone: (tone: LightTone) => void
}

/**
 * A round glow that grows and strengthens with brightness, up to three quarters of the card
 * at 100%. It stops at half opacity or less, because white text is hard to read on a stronger color.
 * Its position is the center of the bulb icon: the card padding plus half the icon and row.
 */
function glow(brightness: number, look: keyof typeof LOOKS): string {
  const level = brightness / 100
  const { color, strength } = LOOKS[look]
  const center = `rgb(${color} / ${0.15 + strength * level})`
  return `radial-gradient(circle at 1.875rem 2.375rem, ${center}, transparent ${15 + 60 * level}%)`
}

export function LightTile({ light, nightMode, onToggle, onBrightness, onTone }: LightTileProps) {
  const { zone, name, on, brightness, tone } = light
  const look = nightMode ? 'night' : tone
  return (
    <div
      className="rounded-2xl glass-tile p-4 text-white"
      style={on ? { backgroundImage: glow(brightness, look) } : undefined}
    >
      <button
        type="button"
        aria-pressed={on}
        aria-label={`${zone} light`}
        onClick={onToggle}
        className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-left"
      >
        <Icon name="bulb" className={`size-7 ${on ? LOOKS[look].bulb : ''}`} />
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
        min={5}
        max={100}
        step={5}
        value={brightness}
        disabled={!on}
        aria-label={`${zone} brightness`}
        onChange={event => onBrightness(Number(event.target.value))}
        className="mt-1 h-11 w-full cursor-pointer accent-white disabled:cursor-default disabled:opacity-30"
      />
      <SegmentedControl
        label={`${zone} tone`}
        options={TONES}
        value={tone}
        onChange={onTone}
        disabled={!on || nightMode}
        small
        className="mt-1"
      />
    </div>
  )
}
