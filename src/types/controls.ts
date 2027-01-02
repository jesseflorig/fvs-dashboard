import type { LightReport } from './gateway'

export type LightTone = 'cool' | 'natural' | 'warm'

export interface Light {
  id: string
  name: string
  zone: string
  on: boolean
  brightness: number // percentage 1–100
  tone: LightTone // ignored in night mode
}

/** Red, green and blue, each from 0 to 255. */
export type RgbColor = readonly [number, number, number]

export interface ColorLight {
  on: boolean
  brightness: number // percentage 1–100
  color: RgbColor
}

export interface ColorLightState {
  /** Commands reach the light only when it is ready. */
  status: LightReport['status']
  light: ColorLight
  nightMode: boolean
  /** The last command did not work. */
  failed: boolean
}

export type ClimateMode = 'off' | 'heat' | 'cool'

export interface Climate {
  mode: ClimateMode
  targetF: number
}

export interface VanControls {
  lights: Light[]
  nightMode: boolean // every light shines red
  climate: Climate
  doorLocked: boolean
}

export interface VanControlService {
  /** False until commands reach real devices. */
  readonly connected: boolean
  getState(): VanControls
  subscribe(listener: () => void): () => void
  setLight(id: string, change: Partial<Pick<Light, 'on' | 'brightness' | 'tone'>>): void
  setAllLights(on: boolean): void
  setNightMode(nightMode: boolean): void
  setClimate(change: Partial<Climate>): void
  setDoorLocked(locked: boolean): void
}
