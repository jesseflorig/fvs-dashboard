import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compassPoint, getSunPosition, getSunTimes } from '../src/services/sunService.ts'

const equator = { latitude: 0, longitude: 0 }

test('the sun is on the horizon at sunrise and sunset, in the east and west', () => {
  const washington = { latitude: 38.91, longitude: -77.03 }
  for (const day of ['2026-03-20', '2026-06-21', '2026-12-29']) {
    const { sunrise, sunset } = getSunTimes(new Date(`${day}T17:00:00Z`), washington)
    assert.ok(sunrise && sunset && sunrise < sunset)
    const rising = getSunPosition(sunrise, washington)
    const setting = getSunPosition(sunset, washington)
    assert.ok(Math.abs(rising.altitude + 0.833) < 0.3, `rising at ${rising.altitude}`)
    assert.ok(Math.abs(setting.altitude + 0.833) < 0.3, `setting at ${setting.altitude}`)
    assert.ok(rising.azimuth > 45 && rising.azimuth < 135)
    assert.ok(setting.azimuth > 225 && setting.azimuth < 315)
  }
})

test('the sun is overhead on the equator at noon on an equinox', () => {
  assert.ok(getSunPosition(new Date('2026-03-20T12:07:00Z'), equator).altitude > 88)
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

test('names the nearest compass point', () => {
  assert.deepEqual([0, 22, 23, 180, 359].map(compassPoint), ['N', 'N', 'NE', 'S', 'N'])
})
