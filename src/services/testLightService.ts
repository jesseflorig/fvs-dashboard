import type { ColorLight, ColorLightState, RgbColor } from '../types/controls'
import type { LightChange, LightReport } from '../types/gateway'
import { gatewayService } from './gatewayService.ts'

export const NIGHT_COLOR: RgbColor = [255, 0, 0]
const SETTLE_MS = 2000

const sameColor = (a: RgbColor, b: RgbColor) => a.every((value, i) => value === b[i])

interface LightSource {
  getReport(): LightReport
  subscribe(listener: () => void): () => void
  send(change: LightChange): Promise<void>
}

function matches(light: ColorLight, change: LightChange): boolean {
  return (
    (change.on === undefined || change.on === light.on) &&
    (change.brightness === undefined || change.brightness === light.brightness) &&
    (change.color === undefined || sameColor(change.color, light.color))
  )
}

/** One real color light. */
export function createColorLightService(source: LightSource) {
  const listeners = new Set<() => void>()
  let reported: ColorLight = { on: false, brightness: 100, color: [255, 255, 255] }
  let wanted: LightChange = {} // shown until the light reports it, so the slider does not jump back
  let unsent: LightChange | null = null
  let sending = false
  let settleTimer: ReturnType<typeof setTimeout> | undefined
  let nightMode = false
  let dayColor: RgbColor | null = null // put back after night mode
  let failed = false
  let unsubscribe = () => {}
  let state = read()

  function read(): ColorLightState {
    const report = source.getReport()
    if (report.status === 'ready') {
      const { on, brightness, color } = report
      // Both are missing while the light is off.
      reported = { on, brightness: brightness ?? reported.brightness, color: color ?? reported.color }
      if (!sending && matches(reported, wanted)) wanted = {}
      return { status: 'ready', light: { ...reported, ...wanted }, nightMode, failed }
    }
    wanted = {}
    unsent = null
    return { status: report.status, light: reported, nightMode, failed: false }
  }

  function refresh() {
    state = read()
    listeners.forEach(listener => listener())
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
        await source.send(change)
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

  function set(change: LightChange): void {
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
        unsubscribe = source.subscribe(refresh)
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

export const testLightService = createColorLightService({
  getReport: () => gatewayService.getLight('test'),
  subscribe: gatewayService.subscribe,
  send: change => gatewayService.changeLight('test', change),
})
