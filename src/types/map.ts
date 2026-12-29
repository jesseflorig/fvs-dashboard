export interface Coordinates {
  latitude: number
  longitude: number
}

export interface SavedPlace extends Coordinates {
  id: string
  name: string
}

export interface SunPosition {
  /** Degrees clockwise from north. */
  azimuth: number
  /** Degrees above the horizon. Negative after sunset. */
  altitude: number
}

/** Both are null on days when the sun does not cross the horizon. */
export interface SunTimes {
  sunrise: Date | null
  sunset: Date | null
}
