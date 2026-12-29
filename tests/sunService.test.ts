import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getSunTimes } from '../src/services/sunService.ts'

test('gives early sunset and late sunrise for Washington, DC, in December', () => {
  const { sunrise, sunset } = getSunTimes(new Date('2026-12-29T17:00:00Z'), { latitude: 38.91, longitude: -77.03 })
  const minutesFrom = (actual: Date | null, expected: string) =>
    Math.abs(actual!.getTime() - new Date(expected).getTime()) / 60_000
  assert.ok(minutesFrom(sunrise, '2026-12-29T12:26:00Z') < 2) // 7:26 AM
  assert.ok(minutesFrom(sunset, '2026-12-29T21:54:00Z') < 2) // 4:54 PM
})

test('days are long in summer, short in winter and near 12 hours at the equator', () => {
  const hours = (day: string, latitude: number) => {
    const { sunrise, sunset } = getSunTimes(new Date(`${day}T12:00:00Z`), { latitude, longitude: 0 })
    return (sunset!.getTime() - sunrise!.getTime()) / 3_600_000
  }
  assert.ok(Math.abs(hours('2026-06-21', 0) - 12.1) < 0.1)
  assert.ok(Math.abs(hours('2026-06-21', 51.48) - 16.63) < 0.1) // Greenwich
  assert.ok(Math.abs(hours('2026-12-21', 51.48) - 7.83) < 0.1)
})

test('has no sunrise when the sun stays up or down all day', () => {
  const arctic = { latitude: 80, longitude: 0 }
  for (const day of ['2026-06-21', '2026-12-21']) {
    assert.deepEqual(getSunTimes(new Date(`${day}T12:00:00Z`), arctic), { sunrise: null, sunset: null })
  }
})
