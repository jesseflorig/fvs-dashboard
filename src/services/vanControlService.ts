import type { VanControls, VanControlService } from '../types/controls'
import { sampleControls } from '../data/controls.ts'

export const TARGET_MIN_F = 45
export const TARGET_MAX_F = 85

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** In-memory stand-in for Home Assistant. Commands change only what is on screen. */
export function createSampleControlService(initial: VanControls): VanControlService {
  let state = initial
  const listeners = new Set<() => void>()

  function update(next: VanControls) {
    state = next
    listeners.forEach(listener => listener())
  }

  return {
    connected: false,
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    setLight(id, change) {
      update({
        ...state,
        lights: state.lights.map(light => {
          if (light.id !== id) return light
          const next = { ...light, ...change }
          return { ...next, brightness: clamp(next.brightness, 1, 100) }
        }),
      })
    },
    setAllLights(on) {
      update({ ...state, lights: state.lights.map(light => ({ ...light, on })) })
    },
    setNightMode(nightMode) {
      update({ ...state, nightMode })
    },
    setClimate(change) {
      const next = { ...state.climate, ...change }
      update({
        ...state,
        climate: { ...next, targetF: clamp(next.targetF, TARGET_MIN_F, TARGET_MAX_F) },
      })
    },
    setDoorLocked(doorLocked) {
      update({ ...state, doorLocked })
    },
  }
}

export const vanControlService = createSampleControlService(sampleControls)
