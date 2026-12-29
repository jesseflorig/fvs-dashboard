import { useEffect, useState } from 'react'
import type { Coordinates } from '../../types/map'
import { getSunTimes } from '../../services/sunService'

const REFRESH_MS = 60_000

const showTime = (time: Date | null) =>
  time ? time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'None today'

export function SunPanel({ location }: { location: Coordinates }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), REFRESH_MS)
    return () => clearInterval(timer)
  }, [])

  const { sunrise, sunset } = getSunTimes(now, location)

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
    </dl>
  )
}
