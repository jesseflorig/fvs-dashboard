import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cameraService } from '../src/services/cameraService.ts'

test('lists the four van cameras once each', () => {
  const ids = cameraService.getCameras().map(({ id }) => id)
  assert.equal(new Set(ids).size, 4)
})

test('frame address changes with time so the browser never reuses an old picture', () => {
  const first = cameraService.frameUrl('fleet1-front-driver', 1)
  assert.equal(first, 'https://frigate.fleet1.lan/api/fleet1-front-driver/latest.jpg?h=480&t=1')
  assert.notEqual(first, cameraService.frameUrl('fleet1-front-driver', 2))
})
