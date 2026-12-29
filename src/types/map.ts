export interface Coordinates {
  latitude: number
  longitude: number
}

export interface SavedPlace extends Coordinates {
  id: string
  name: string
}

/** Both are null on days when the sun does not cross the horizon. */
export interface SunTimes {
  sunrise: Date | null
  sunset: Date | null
}
