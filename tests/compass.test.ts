import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compassPoint } from '../src/services/compass.ts'

test('names the nearest compass point', () => {
  assert.deepEqual([0, 22, 23, 180, 359, -90].map(compassPoint), ['N', 'N', 'NE', 'S', 'N', 'W'])
})
