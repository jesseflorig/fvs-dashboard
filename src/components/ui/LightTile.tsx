import type { ReactNode } from 'react'
import type { ColorLight, Light, LightTone, RgbColor } from '../../types/controls'
import { Icon } from './Icon'
import { SegmentedControl } from './SegmentedControl'

const TONES: { id: LightTone; label: string }[] = [
  { id: 'cool', label: 'Cool' },
  { id: 'natural', label: 'Natural' },
  { id: 'warm', label: 'Warm' },
]

const COLORS: { label: string; color: RgbColor }[] = [
  { label: 'White', color: [255, 255, 255] },
  { label: 'Warm white', color: [255, 180, 100] },
  { label: 'Red', color: [255, 0, 0] },
  { label: 'Green', color: [0, 255, 0] },
  { label: 'Blue', color: [0, 0, 255] },
  { label: 'Purple', color: [160, 0, 255] },
]

interface Look {
  color: string
  strength: number
  bulb: string
}

// Paler colors get less strength at full brightness, so white text stays readable.
const LOOKS: Record<LightTone | 'night', Look> = {
  cool: { color: '124 212 253', strength: 0.3, bulb: 'text-primary-100' }, // blue-light-300
  natural: { color: '255 250 235', strength: 0.2, bulb: 'text-white' }, // warning-25
  warm: { color: '254 200 75', strength: 0.35, bulb: 'text-warning-100' }, // warning-300
  night: { color: '240 68 56', strength: 0.35, bulb: 'text-error-200' }, // error-500
}

function colorLook(color: RgbColor): Look {
  const [red, green, blue] = color
  const paleness = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255
  return { color: color.join(' '), strength: 0.4 - 0.2 * paleness, bulb: 'text-white' }
}

/**
 * A round glow that grows and strengthens with brightness, up to three quarters of the card
 * at 100%. It stops at just over half opacity, because white text is hard to read on a stronger color.
 * Its position is the center of the bulb icon: the card padding plus half the icon and row.
 */
function glow(brightness: number, { color, strength }: Look): string {
  const level = brightness / 100
  const center = `rgb(${color} / ${0.15 + strength * level})`
  return `radial-gradient(circle at 1.875rem 2.375rem, ${center}, transparent ${15 + 60 * level}%)`
}

const TILE = 'rounded-2xl glass-tile p-4 text-white'

function Names({ zone, name, quiet }: { zone: string; name: string; quiet: boolean }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block font-semibold">{zone}</span>
      {name !== zone && <span className={`block truncate text-sm ${quiet ? 'text-gray-300' : ''}`}>{name}</span>}
    </span>
  )
}

interface DimmableTileProps {
  zone: string
  name: string
  on: boolean
  brightness: number
  look: Look
  onToggle: () => void
  onBrightness: (value: number) => void
  children: ReactNode
}

function DimmableTile({ zone, name, on, brightness, look, onToggle, onBrightness, children }: DimmableTileProps) {
  return (
    <div className={TILE} style={on ? { backgroundImage: glow(brightness, look) } : undefined}>
      <button
        type="button"
        aria-pressed={on}
        aria-label={`${zone} light`}
        onClick={onToggle}
        className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-left"
      >
        <Icon name="bulb" className={`size-7 ${on ? look.bulb : ''}`} />
        <Names zone={zone} name={name} quiet={!on} />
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
      {children}
    </div>
  )
}

interface LightTileProps {
  light: Light
  nightMode: boolean
  onToggle: () => void
  onBrightness: (value: number) => void
  onTone: (tone: LightTone) => void
}

export function LightTile({ light, nightMode, onToggle, onBrightness, onTone }: LightTileProps) {
  const { zone, name, on, brightness, tone } = light
  return (
    <DimmableTile zone={zone} name={name} on={on} brightness={brightness}
      look={LOOKS[nightMode ? 'night' : tone]} onToggle={onToggle} onBrightness={onBrightness}>
      <SegmentedControl
        label={`${zone} tone`}
        options={TONES}
        value={tone}
        onChange={onTone}
        disabled={!on || nightMode}
        small
        className="mt-1"
      />
    </DimmableTile>
  )
}

interface ColorLightTileProps {
  zone: string
  name: string
  light: ColorLight
  nightMode: boolean
  onToggle: () => void
  onBrightness: (value: number) => void
  onColor: (color: RgbColor) => void
}

export function ColorLightTile({ zone, name, light, nightMode, onToggle, onBrightness, onColor }: ColorLightTileProps) {
  const { on, brightness, color } = light
  const disabled = !on || nightMode
  return (
    <DimmableTile zone={zone} name={name} on={on} brightness={brightness}
      look={nightMode ? LOOKS.night : colorLook(color)} onToggle={onToggle} onBrightness={onBrightness}>
      <div role="group" aria-label={`${zone} color`}
        className={`mt-1 flex min-h-7 items-center justify-between ${disabled ? 'opacity-30' : ''}`}>
        {COLORS.map(option => {
          const chosen = option.color.join() === color.join()
          return (
            <button key={option.label} type="button" aria-label={option.label} title={option.label}
              aria-pressed={chosen} disabled={disabled} onClick={() => onColor(option.color)}
              style={{ backgroundColor: `rgb(${option.color.join(' ')})` }}
              // The circle still responds to touches just around it, to stay easy to hit.
              className={`relative size-5 cursor-pointer rounded-full ring-white before:absolute before:-inset-x-1 before:-inset-y-3 disabled:cursor-default ${
                chosen ? 'ring-2 ring-offset-2 ring-offset-gray-900' : 'ring-1 ring-white/40'
              }`}
            />
          )
        })}
      </div>
    </DimmableTile>
  )
}

/** Stands in for a real light that cannot be controlled right now. */
export function UnavailableLightTile({ zone, name, children }: { zone: string; name: string; children: ReactNode }) {
  return (
    <div className={`${TILE} flex flex-col`}>
      <div className="flex min-h-11 items-center gap-3">
        <Icon name="bulb" className="size-7 opacity-50" />
        <Names zone={zone} name={name} quiet />
      </div>
      <div className="flex min-h-19 flex-1 items-center justify-center text-center text-sm text-gray-300">{children}</div>
    </div>
  )
}
