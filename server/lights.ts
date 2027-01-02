import type { RgbColor } from '../src/types/controls'
import type { LightChange, LightReport } from '../src/types/gateway'
import type { HomeAssistantState, ServiceCall } from './homeAssistant'

/**
 * Everything the dashboard may control, by the name used in its requests. Anyone who can open the
 * dashboard can use these without signing in, so nothing that guards the van belongs here.
 */
export const LIGHTS: Readonly<Record<string, string>> = {
  test: 'light.feather_rgb_light_rgb_light',
}

const isWhole = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max

const isColor = (value: unknown): value is RgbColor =>
  Array.isArray(value) && value.length === 3 && value.every(part => isWhole(part, 0, 255))

/** The change in a request, or null if any part of it is unexpected. */
export function parseChange(body: unknown): LightChange | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null
  const entries = Object.entries(body)
  const valid = entries.every(([name, value]) =>
    (name === 'on' && typeof value === 'boolean') ||
    (name === 'brightness' && isWhole(value, 1, 100)) ||
    (name === 'color' && isColor(value)))
  return valid && entries.length > 0 ? (body as LightChange) : null
}

export function toServiceCall(entityId: string, { on, brightness, color }: LightChange): ServiceCall {
  if (on === false) return { domain: 'light', service: 'turn_off', entityId }
  return {
    domain: 'light',
    service: 'turn_on',
    entityId,
    data: { ...(brightness && { brightness_pct: brightness }), ...(color && { rgb_color: color }) },
  }
}

export function readLight({ status, entities }: HomeAssistantState, entityId: string): LightReport {
  if (status !== 'connected') return { status }
  const entity = entities[entityId]
  if (!entity || !['on', 'off'].includes(entity.state)) return { status: 'offline' }
  const { brightness, rgb_color: color } = entity.attributes
  return {
    status: 'ready',
    on: entity.state === 'on',
    brightness: typeof brightness === 'number' ? Math.max(1, Math.round((brightness / 255) * 100)) : null,
    color: isColor(color) ? color : null,
  }
}
