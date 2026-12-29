import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleControls } from '../src/data/controls.ts'
import { createSampleControlService, TARGET_MAX_F } from '../src/services/vanControlService.ts'

test('changes one light and notifies until unsubscribed', () => {
  const service = createSampleControlService(sampleControls)
  let calls = 0
  const unsubscribe = service.subscribe(() => calls++)

  service.setLight('cab', { on: true })
  assert.equal(service.getState().lights.find(l => l.id === 'cab')?.on, true)
  assert.equal(service.getState().lights.find(l => l.id === 'bedroom')?.on, false)
  assert.equal(calls, 1)

  unsubscribe()
  service.setAllLights(false)
  assert.equal(calls, 1)
  assert.ok(service.getState().lights.every(l => !l.on))
})

test('night mode leaves each light on or off, at its own brightness', () => {
  const service = createSampleControlService(sampleControls)
  assert.equal(service.getState().nightMode, false)

  service.setNightMode(true)
  assert.equal(service.getState().nightMode, true)
  assert.deepEqual(service.getState().lights, sampleControls.lights)

  service.setAllLights(true)
  assert.equal(service.getState().nightMode, true)

  service.setNightMode(false)
  assert.equal(service.getState().nightMode, false)
})

test('keeps brightness and temperature within range', () => {
  const service = createSampleControlService(sampleControls)
  service.setLight('cab', { brightness: 0 })
  service.setClimate({ targetF: 200 })
  assert.equal(service.getState().lights.find(l => l.id === 'cab')?.brightness, 1)
  assert.equal(service.getState().climate.targetF, TARGET_MAX_F)
})

test('reports that it is not connected to devices', () => {
  assert.equal(createSampleControlService(sampleControls).connected, false)
})
