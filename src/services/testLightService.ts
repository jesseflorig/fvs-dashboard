import type { ColorLight, ColorLightState, RgbColor } from '../types/controls'
import type { Entity, HomeAssistant } from '../types/homeAssistant'
import { TEST_LIGHT_ID } from '../data/home-assistant.ts'
import { homeAssistant } from './homeAssistantService.ts'

export const NIGHT_COLOR: RgbColor = [255, 0, 0]
const SETTLE_MS = 2000

type Change = Partial<ColorLight>

const sameColor = (a: RgbColor, b: RgbColor) => a.every((value, i) => value === b[i])

/** Home Assistant leaves out the color and brightness while the light is off. */
function readLight(entity: Entity, last: ColorLight): ColorLight {
  const { brightness, rgb_color: color } = entity.attributes
  return {
    on: entity.state === 'on',
    brightness: typeof brightness === 'number' ? Math.max(1, Math.round((brightness / 255) * 100)) : last.brightness,
    color: Array.isArray(color) && color.length === 3 ? (color as unknown as RgbColor) : last.color,
  }
}

function matches(light: ColorLight, change: Change): boolean {
  return (
    (change.on === undefined || change.on === light.on) &&
    (change.brightness === undefined || change.brightness === light.brightness) &&
    (change.color === undefined || sameColor(change.color, light.color))
  )
}

/** One color light in Home Assistant. */
export function createColorLightService(hass: HomeAssistant, entityId: string) {
  const listeners = new Set<() => void>()
  let reported: ColorLight = { on: false, brightness: 100, color: [255, 255, 255] }
  let wanted: Change = {} // shown until the light reports it, so the slider does not jump back
  let unsent: Change | null = null
  let sending = false
  let settleTimer: ReturnType<typeof setTimeout> | undefined
  let nightMode = false
  let dayColor: RgbColor | null = null // put back after night mode
  let failed = false
  let unsubscribe = () => {}
  let state = read()

  function read(): ColorLightState {
    const { status, entities } = hass.getState()
    const entity = entities[entityId]
    if (status === 'connected' && entity && ['on', 'off'].includes(entity.state)) {
      reported = readLight(entity, reported)
      if (!sending && matches(reported, wanted)) wanted = {}
      return { status: 'ready', light: { ...reported, ...wanted }, nightMode, failed }
    }
    wanted = {}
    unsent = null
    return { status: status === 'connected' ? 'offline' : status, light: reported, nightMode, failed: false }
  }

  function refresh() {
    state = read()
    listeners.forEach(listener => listener())
  }

  function send({ on, brightness, color }: Change): Promise<void> {
    if (on === false) return hass.callService({ domain: 'light', service: 'turn_off', entityId })
    return hass.callService({
      domain: 'light',
      service: 'turn_on',
      entityId,
      data: { ...(brightness && { brightness_pct: brightness }), ...(color && { rgb_color: color }) },
    })
  }

  /** Sends one command at a time. Dragging the slider merges the values in between. */
  async function flush() {
    if (sending) return
    sending = true
    clearTimeout(settleTimer)
    failed = false
    while (unsent) {
      const change = unsent
      unsent = null
      try {
        await send(change)
      } catch {
        unsent = null
        wanted = {}
        failed = true
      }
    }
    sending = false
    refresh()
    settleTimer = setTimeout(() => {
      wanted = {}
      refresh()
    }, SETTLE_MS)
  }

  function set(change: Change): void {
    if (state.status !== 'ready') return
    // Setting a color or brightness would turn the light on.
    if (!state.light.on && change.on !== true) return
    const next = { ...change }
    if (next.color) dayColor = null
    if (next.on && nightMode) next.color = NIGHT_COLOR
    else if (next.on && dayColor) {
      next.color = dayColor
      dayColor = null
    }
    unsent = { ...unsent, ...next }
    wanted = { ...wanted, ...next }
    flush()
    refresh()
  }

  return {
    getState: () => state,
    subscribe(listener: () => void): () => void {
      if (listeners.size === 0) {
        unsubscribe = hass.subscribe(refresh)
        state = read() // it may have changed while nothing was listening
      }
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) unsubscribe()
      }
    },
    setLight: set,
    /** Shines red until it ends, then returns to the earlier color. */
    setNightMode(on: boolean): void {
      if (on === nightMode) return
      const { light, status } = state
      nightMode = on
      if (on) {
        set({ color: NIGHT_COLOR })
        if (status === 'ready') dayColor = light.color
      } else if (dayColor && light.on) set({ color: dayColor })
      refresh()
    },
  }
}

export const testLightService = createColorLightService(homeAssistant, TEST_LIGHT_ID)
