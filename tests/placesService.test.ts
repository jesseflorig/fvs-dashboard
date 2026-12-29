import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPlacesService, distanceMiles, formatDistance } from '../src/services/placesService.ts'

function fakeStorage(initial: string | null = null): Storage {
  let value = initial
  return {
    getItem: () => value,
    setItem: (_key: string, next: string) => { value = next },
  } as unknown as Storage
}

const spot = { latitude: 40, longitude: -100 }

test('remembers added places, removes one and notifies until unsubscribed', () => {
  const storage = fakeStorage()
  const service = createPlacesService(() => storage)
  let calls = 0
  const unsubscribe = service.subscribe(() => calls++)
  service.add('Camp', spot)
  service.add('Water', spot)
  unsubscribe()

  service.remove(service.getState()[0].id)
  assert.equal(calls, 2)
  const reloaded = createPlacesService(() => storage).getState()
  assert.deepEqual(reloaded.map(({ name, latitude, longitude }) => ({ name, latitude, longitude })), [
    { name: 'Water', ...spot },
  ])
})

test('skips saved places that are unusable', () => {
  const good = { id: 'a', name: 'Camp', ...spot }
  const saved = JSON.stringify([good, null, { ...good, latitude: 200 }, { id: 'b' }])
  assert.deepEqual(createPlacesService(() => fakeStorage(saved)).getState(), [good])
  for (const broken of ['not json', 'null', '{}']) {
    assert.deepEqual(createPlacesService(() => fakeStorage(broken)).getState(), [])
  }
})

test('still works when the browser blocks storage', () => {
  const service = createPlacesService(() => { throw new Error('blocked') })
  service.add('Camp', spot)
  assert.equal(service.getState().length, 1)
})

test('measures and formats distance', () => {
  const newYork = { latitude: 40.7128, longitude: -74.006 }
  const losAngeles = { latitude: 34.0522, longitude: -118.2437 }
  assert.ok(Math.abs(distanceMiles(newYork, losAngeles) - 2446) < 5)
  assert.equal(distanceMiles(spot, spot), 0)
  assert.deepEqual([0.05, 3.14, 2445.6].map(formatDistance), ['264 ft', '3.1 mi', '2,446 mi'])
})
