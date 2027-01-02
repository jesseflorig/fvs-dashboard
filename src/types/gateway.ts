import type { RgbColor } from './controls'

/** Home Assistant leaves out the brightness and color while a light is off. */
export type LightReport =
  | { status: 'connecting' | 'unreachable' | 'refused' | 'offline' }
  | { status: 'ready'; on: boolean; brightness: number | null; color: RgbColor | null }

export interface LightChange {
  on?: boolean
  brightness?: number // percentage 1–100
  color?: RgbColor
}

/** What the gateway sends whenever something changes, and every 15 seconds in between. */
export interface GatewayState {
  lights: Record<string, LightReport | undefined>
}
