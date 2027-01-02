import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSettingsService, fitNavPosition, NAV_POSITIONS } from '../src/services/settingsService.ts'

function fakeStorage(initial: string | null = null): Storage {
  let value = initial
  return {
    getItem: () => value,
    setItem: (_key: string, next: string) => { value = next },
  } as unknown as Storage
}

test('nav bar starts at the bottom', () => {
  assert.equal(createSettingsService(() => fakeStorage()).getState().navPosition, 'bottom')
})

test('remembers the chosen position and notifies until unsubscribed', () => {
  const storage = fakeStorage()
  const service = createSettingsService(() => storage)
  let calls = 0
  const unsubscribe = service.subscribe(() => calls++)
  service.setNavPosition('left')
  unsubscribe()
  service.setNavPosition('right')
  assert.equal(calls, 1)
  assert.equal(createSettingsService(() => storage).getState().navPosition, 'right')
})

test('falls back to the bottom when the saved value is unusable', () => {
  for (const saved of ['not json', 'null', '{"navPosition":"middle"}']) {
    assert.equal(createSettingsService(() => fakeStorage(saved)).getState().navPosition, 'bottom')
  }
})

test('still works when the browser blocks storage', () => {
  const service = createSettingsService(() => { throw new Error('blocked') })
  service.setNavPosition('top')
  assert.equal(service.getState().navPosition, 'top')
})

test('camera previews start lighter, also for settings saved before the choice existed', () => {
  for (const saved of [null, '{"navPosition":"left"}', '{"cameraPreviews":"fastest"}']) {
    assert.equal(createSettingsService(() => fakeStorage(saved)).getState().cameraPreviews, 'lighter')
  }
})

test('glass clarity starts in the middle when the saved value is missing or out of range', () => {
  for (const saved of [null, '{"navPosition":"left"}', '{"glassClarity":"80"}', '{"glassClarity":101}', '{"glassClarity":-5}']) {
    assert.equal(createSettingsService(() => fakeStorage(saved)).getState().glassClarity, 50)
  }
})

test('remembers glass clarity, including fully frosted', () => {
  for (const clarity of [0, 100]) {
    const storage = fakeStorage()
    createSettingsService(() => storage).setGlassClarity(clarity)
    assert.equal(createSettingsService(() => storage).getState().glassClarity, clarity)
  }
})

test('changing one setting keeps the others', () => {
  const storage = fakeStorage()
  const service = createSettingsService(() => storage)
  service.setNavPosition('left')
  service.setCameraPreviews('faster')
  service.setGlassClarity(80)
  assert.deepEqual(createSettingsService(() => storage).getState(), {
    navPosition: 'left',
    cameraPreviews: 'faster',
    glassClarity: 80,
  })
})

test('narrow screens keep the bar at the top or bottom', () => {
  assert.deepEqual(NAV_POSITIONS.map(saved => fitNavPosition(saved, 'narrow')), ['bottom', 'bottom', 'top', 'bottom'])
})

test('short screens keep the bar on the left or right', () => {
  assert.deepEqual(NAV_POSITIONS.map(saved => fitNavPosition(saved, 'short')), ['left', 'right', 'left', 'left'])
})

test('roomy screens use the saved position', () => {
  assert.deepEqual(NAV_POSITIONS.map(saved => fitNavPosition(saved, 'roomy')), NAV_POSITIONS)
})
