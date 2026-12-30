import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cameraService } from '../src/services/cameraService.ts'

test('lists the four van cameras once each', () => {
  const ids = cameraService.getCameras().map(({ id }) => id)
  assert.equal(new Set(ids).size, 4)
})

test('frame address changes with time so the browser never reuses an old picture', () => {
  const first = cameraService.frameUrl('fleet1-front-driver', 'faster', 1)
  assert.equal(first, 'https://frigate.fleet1.lan/api/fleet1-front-driver/latest.jpg?height=480&t=1')
  assert.notEqual(first, cameraService.frameUrl('fleet1-front-driver', 'faster', 2))
})

test('lighter previews ask for a smaller, more compressed picture', () => {
  assert.equal(
    cameraService.frameUrl('fleet1-front-driver', 'lighter', 1),
    'https://frigate.fleet1.lan/api/fleet1-front-driver/latest.jpg?height=240&quality=55&t=1',
  )
})

test('links to the matching Home Assistant camera', () => {
  assert.equal(
    cameraService.homeAssistantUrl('fleet1-front-driver'),
    'https://hass.fleet1.lan/?more-info-entity-id=camera.fleet1_front_driver',
  )
})
