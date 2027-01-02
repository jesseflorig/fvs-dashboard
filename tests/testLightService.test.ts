import assert from 'node:assert/strict'
import { beforeEach, mock, test } from 'node:test'
import { createColorLightService, NIGHT_COLOR } from '../src/services/testLightService.ts'
import type { HomeAssistant, HomeAssistantState, ServiceCall } from '../src/types/homeAssistant.ts'

const ID = 'light.test'
const BLUE = [0, 0, 255] as const
const GREEN = [0, 255, 0] as const

const tick = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }

beforeEach(() => {
  mock.timers.reset()
  mock.timers.enable({ apis: ['setTimeout'] })
})

function setUp(state = 'on', attributes: Record<string, unknown> = { brightness: 128, rgb_color: BLUE }) {
  let current: HomeAssistantState = { status: 'connected', entities: { [ID]: { state, attributes } } }
  let listener = () => {}
  const calls: (ServiceCall & { finish: () => void; fail: () => void })[] = []
  const hass: HomeAssistant = {
    getState: () => current,
    subscribe: next => { listener = next; return () => {} },
    callService: call => new Promise((resolve, reject) => {
      calls.push({ ...call, finish: resolve, fail: () => reject(new Error('refused')) })
    }),
    signIn: () => {},
    signOut: async () => {},
  }
  const light = createColorLightService(hass, ID)
  light.subscribe(() => {})
  return {
    light,
    calls,
    shown: () => light.getState().light,
    setStatus(status: HomeAssistantState['status']) { current = { ...current, status }; listener() },
    report(next: string, nextAttributes: Record<string, unknown> = {}) {
      current = { ...current, entities: { [ID]: { state: next, attributes: nextAttributes } } }
      listener()
    },
  }
}

test('reads the light and keeps its last color and brightness while it is off', () => {
  const { light, shown, report } = setUp()
  assert.deepEqual(light.getState(), {
    status: 'ready', light: { on: true, brightness: 50, color: BLUE }, nightMode: false, failed: false,
  })
  report('off', { brightness: null, rgb_color: null })
  assert.deepEqual(shown(), { on: false, brightness: 50, color: BLUE })
})

test('is ready only when Home Assistant and the light can both be reached', () => {
  const { light, calls, setStatus, report } = setUp()
  report('unavailable')
  assert.equal(light.getState().status, 'offline')
  light.setLight({ on: false })
  for (const status of ['signed-out', 'connecting', 'unreachable'] as const) {
    setStatus(status)
    assert.equal(light.getState().status, status)
    light.setLight({ on: false })
  }
  assert.equal(calls.length, 0)
})

test('shows a change at once and waits for the light to confirm it', async () => {
  const { light, calls, shown, report } = setUp()
  light.setLight({ on: false })
  assert.equal(shown().on, false)
  assert.equal(calls[0].service, 'turn_off')
  calls[0].finish()
  await tick()
  assert.equal(shown().on, false)
  report('off')
  mock.timers.tick(2000)
  assert.equal(shown().on, false)
})

test('goes back to what the light reports when it never confirms', async () => {
  const { light, calls, shown } = setUp()
  light.setLight({ color: GREEN })
  calls[0].finish()
  await tick()
  assert.deepEqual(shown().color, GREEN)
  mock.timers.tick(2000)
  assert.deepEqual(shown().color, BLUE)
})

test('dragging the slider sends one command at a time and ends on the last value', async () => {
  const { light, calls, shown } = setUp()
  for (const brightness of [55, 60, 65, 70]) light.setLight({ brightness })
  assert.equal(calls.length, 1)
  assert.equal(shown().brightness, 70)
  calls[0].finish()
  await tick()
  assert.deepEqual(calls.map(call => call.data), [{ brightness_pct: 55 }, { brightness_pct: 70 }])
})

test('a refused command is reported and undone, until the next one', async () => {
  const { light, calls, shown } = setUp()
  light.setLight({ brightness: 90 })
  calls[0].fail()
  await tick()
  assert.equal(light.getState().failed, true)
  assert.equal(shown().brightness, 50)
  light.setLight({ brightness: 80 })
  assert.equal(light.getState().failed, false)
})

test('a color or brightness does not turn the light on', () => {
  const { light, calls } = setUp('off')
  light.setLight({ brightness: 90 })
  light.setLight({ color: GREEN })
  assert.equal(calls.length, 0)
})

test('night mode turns a lit light red and then restores its color', async () => {
  const { light, calls, report } = setUp()
  light.setNightMode(true)
  assert.deepEqual(calls[0].data, { rgb_color: NIGHT_COLOR })
  calls[0].finish()
  report('on', { brightness: 128, rgb_color: NIGHT_COLOR })
  await tick()
  light.setNightMode(false)
  assert.deepEqual(calls[1].data, { rgb_color: BLUE })
})

test('night mode leaves a dark light off, and it still comes on in the right color', async () => {
  const { light, calls, report } = setUp()
  report('off')
  light.setNightMode(true)
  assert.equal(calls.length, 0)
  light.setLight({ on: true })
  assert.deepEqual(calls[0].data, { rgb_color: NIGHT_COLOR })
  calls[0].finish()
  report('on', { brightness: 128, rgb_color: NIGHT_COLOR })
  await tick()
  light.setLight({ on: false })
  calls[1].finish()
  report('off')
  await tick()
  light.setNightMode(false)
  assert.equal(calls.length, 2)
  light.setLight({ on: true })
  assert.deepEqual(calls[2].data, { rgb_color: BLUE })
})
