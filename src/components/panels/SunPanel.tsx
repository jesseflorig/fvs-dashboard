import { useEffect, useState } from 'react'
import type { Coordinates } from '../../types/map'
import { compassPoint, getSunPosition, getSunTimes } from '../../services/sunService'
import { Icon } from '../ui/Icon'

const REFRESH_MS = 60_000

const showTime = (time: Date | null) =>
  time ? time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'None today'

/** `bearing` is the compass direction at the top of the map, so the arrow can point at the sun. */
export function SunPanel({ location, bearing }: { location: Coordinates; bearing: number }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), REFRESH_MS)
    return () => clearInterval(timer)
  }, [])

  const { sunrise, sunset } = getSunTimes(now, location)
  const { azimuth, altitude } = getSunPosition(now, location)

  return (
    <dl className="flex flex-wrap gap-x-5 gap-y-1 rounded-2xl glass px-4 py-2 text-sm text-white">
      <div>
        <dt className="text-gray-300">Sunrise</dt>
        <dd className="font-medium">{showTime(sunrise)}</dd>
      </div>
      <div>
        <dt className="text-gray-300">Sunset</dt>
        <dd className="font-medium">{showTime(sunset)}</dd>
      </div>
      <div>
        <dt className="text-gray-300">Sun</dt>
        <dd className="flex items-center gap-1 font-medium">
          {altitude > 0 ? (
            <>
              <span className="text-warning-300" style={{ rotate: `${azimuth - bearing}deg` }}>
                <Icon name="arrowUp" className="size-4" />
              </span>
              {compassPoint(azimuth)}, {Math.round(altitude)}° high
            </>
          ) : (
            'Below horizon'
          )}
        </dd>
      </div>
    </dl>
  )
}
