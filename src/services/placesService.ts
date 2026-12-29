import type { Coordinates, SavedPlace } from '../types/map'

const STORAGE_KEY = 'fvs-dashboard.places'
const EARTH_RADIUS_MILES = 3958.8

function isPlace(value: unknown): value is SavedPlace {
  const place = value as Partial<SavedPlace> | null
  return (
    typeof place?.id === 'string' &&
    typeof place.name === 'string' &&
    typeof place.latitude === 'number' &&
    Math.abs(place.latitude) <= 90 &&
    typeof place.longitude === 'number' &&
    Math.abs(place.longitude) <= 180
  )
}

function load(getStorage: () => Storage): SavedPlace[] {
  try {
    const saved: unknown = JSON.parse(getStorage().getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter(isPlace) : []
  } catch {
    return [] // storage is blocked or its contents are unreadable
  }
}

/** Places saved in this browser only. They stay out of the code because the repository is public. */
export function createPlacesService(getStorage: () => Storage) {
  let state = load(getStorage)
  const listeners = new Set<() => void>()

  function update(next: SavedPlace[]) {
    state = next
    try {
      getStorage().setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // The change still applies until the page reloads.
    }
    listeners.forEach(listener => listener())
  }

  return {
    getState: () => state,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    add(name: string, { latitude, longitude }: Coordinates): void {
      update([...state, { id: crypto.randomUUID(), name, latitude, longitude }])
    },
    remove(id: string): void {
      update(state.filter(place => place.id !== id))
    },
  }
}

export const placesService = createPlacesService(() => window.localStorage)

/** Straight-line distance, not driving distance. */
export function distanceMiles(from: Coordinates, to: Coordinates): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180
  const a =
    Math.sin(radians(to.latitude - from.latitude) / 2) ** 2 +
    Math.cos(radians(from.latitude)) *
      Math.cos(radians(to.latitude)) *
      Math.sin(radians(to.longitude - from.longitude) / 2) ** 2
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.min(1, Math.sqrt(a)))
}

export function formatDistance(miles: number): string {
  if (miles < 0.1) return `${Math.round(miles * 5280)} ft`
  return `${miles < 10 ? miles.toFixed(1) : Math.round(miles).toLocaleString()} mi`
}
