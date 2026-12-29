import type { Coordinates, SunTimes } from '../types/map'

const DAY_MS = 86_400_000
const J2000_MS = Date.UTC(2000, 0, 1, 12)
const HORIZON = -0.833 // the sun's upper edge, allowing for the air bending its light

const sin = (degrees: number) => Math.sin((degrees * Math.PI) / 180)
const cos = (degrees: number) => Math.cos((degrees * Math.PI) / 180)
const toDegrees = (radians: number) => (radians * 180) / Math.PI

/** Low-precision solar position, good to a minute or two for sunrise and sunset. */
function sunAt(days: number) {
  const anomaly = 357.5291 + 0.98560028 * days
  const longitude = anomaly + 282.9372 + 1.9148 * sin(anomaly) + 0.02 * sin(2 * anomaly)
  return {
    anomaly,
    longitude,
    declination: toDegrees(Math.asin(sin(longitude) * sin(23.4397))),
  }
}

/** Sunrise and sunset for the calendar day that `date` falls on in this browser's time zone. */
export function getSunTimes(date: Date, { latitude, longitude }: Coordinates): SunTimes {
  const localNoon = new Date(date).setHours(12, 0, 0, 0)
  const cycle = Math.round((localNoon - J2000_MS) / DAY_MS + longitude / 360)
  const meanNoon = cycle - longitude / 360
  const sun = sunAt(meanNoon)
  const solarNoon = meanNoon + 0.0053 * sin(sun.anomaly) - 0.0069 * sin(2 * sun.longitude)

  const cosHalfDay =
    (sin(HORIZON) - sin(latitude) * sin(sun.declination)) / (cos(latitude) * cos(sun.declination))
  if (Math.abs(cosHalfDay) > 1) return { sunrise: null, sunset: null }

  const halfDay = toDegrees(Math.acos(cosHalfDay)) / 360
  const toDate = (days: number) => new Date(J2000_MS + days * DAY_MS)
  return { sunrise: toDate(solarNoon - halfDay), sunset: toDate(solarNoon + halfDay) }
}
