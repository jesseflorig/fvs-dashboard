import assert from 'node:assert/strict'
import { beforeEach, mock, test } from 'node:test'
import { createColorLightService, NIGHT_COLOR } from '../src/services/testLightService.ts'
import type { LightChange, LightReport } from '../src/types/gateway.ts'

const BLUE = [0, 0, 255] as const
const GREEN = [0, 255, 0] as const

const tick = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }

beforeEach(() => {
  mock.timers.reset()
  mock.timers.enable({ apis: ['setTimeout'] })
})

const lit = { status: 'ready', on: true, brightness: 50, color: BLUE } as const
const dark = { status: 'ready', on: false, brightness: null, color: null } as const

function setUp(first: LightReport = lit) {
  let current = first
  let listener = () => {}
  const calls: { change: LightChange; finish: () => void; fail: () => void }[] = []
  const light = createColorLightService({
    getReport: () => current,
    subscribe: next => { listener = next; return () => {} },
    send: change => new Promise((resolve, reject) => {
      calls.push({ change, finish: resolve, fail: () => reject(new Error('refused')) })
    }),
  })
  light.subscribe(() => {})
  return {
    light,
    calls,
    shown: () => light.getState().light,
    report(next: LightReport) { current = next; listener() },
  }
}

test('reads the light and keeps its last color and brightness while it is off', () => {
  const { light, shown, report } = setUp()
  assert.deepEqual(light.getState(), {
    status: 'ready', light: { on: true, brightness: 50, color: BLUE }, nightMode: false, failed: false,
  })
  report(dark)
  assert.deepEqual(shown(), { on: false, brightness: 50, color: BLUE })
})

test('sends nothing unless the light is ready', () => {
  const { light, calls, report } = setUp()
  for (const status of ['offline', 'refused', 'connecting', 'unreachable'] as const) {
    report({ status })
    assert.equal(light.getState().status, status)
    light.setLight({ on: false })
  }
  assert.equal(calls.length, 0)
})

test('shows a change at once and waits for the light to confirm it', async () => {
  const { light, calls, shown, report } = setUp()
  light.setLight({ on: false })
  assert.equal(shown().on, false)
  assert.deepEqual(calls[0].change, { on: false })
  calls[0].finish()
  await tick()
  assert.equal(shown().on, false)
  report(dark)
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
  assert.deepEqual(calls.map(call => call.change), [{ brightness: 55 }, { brightness: 70 }])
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
  const { light, calls } = setUp(dark)
  light.setLight({ brightness: 90 })
  light.setLight({ color: GREEN })
  assert.equal(calls.length, 0)
})

test('night mode turns a lit light red and then restores its color', async () => {
  const { light, calls, report } = setUp()
  light.setNightMode(true)
  assert.deepEqual(calls[0].change, { color: NIGHT_COLOR })
  calls[0].finish()
  report({ ...lit, color: NIGHT_COLOR })
  await tick()
  light.setNightMode(false)
  assert.deepEqual(calls[1].change, { color: BLUE })
})

test('night mode leaves a dark light off, and it still comes on in the right color', async () => {
  const { light, calls, report } = setUp()
  report(dark)
  light.setNightMode(true)
  assert.equal(calls.length, 0)
  light.setLight({ on: true })
  assert.deepEqual(calls[0].change, { on: true, color: NIGHT_COLOR })
  calls[0].finish()
  report({ ...lit, color: NIGHT_COLOR })
  await tick()
  light.setLight({ on: false })
  calls[1].finish()
  report(dark)
  await tick()
  light.setNightMode(false)
  assert.equal(calls.length, 2)
  light.setLight({ on: true })
  assert.deepEqual(calls[2].change, { on: true, color: BLUE })
})
