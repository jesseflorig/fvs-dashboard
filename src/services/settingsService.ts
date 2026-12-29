import type { NavPosition, Settings } from '../types/settings'

export const NAV_POSITIONS: readonly NavPosition[] = ['left', 'right', 'top', 'bottom']

const STORAGE_KEY = 'fvs-dashboard.settings'
const DEFAULTS: Settings = { navPosition: 'bottom' }

function load(getStorage: () => Storage): Settings {
  try {
    const saved = JSON.parse(getStorage().getItem(STORAGE_KEY) ?? '{}') as Partial<Settings> | null
    const navPosition = NAV_POSITIONS.find(position => position === saved?.navPosition)
    return { navPosition: navPosition ?? DEFAULTS.navPosition }
  } catch {
    return DEFAULTS // storage is blocked or its contents are unreadable
  }
}

/** Settings for this browser only. Other screens keep their own. */
export function createSettingsService(getStorage: () => Storage) {
  let state = load(getStorage)
  const listeners = new Set<() => void>()

  return {
    getState: () => state,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    setNavPosition(navPosition: NavPosition): void {
      state = { navPosition }
      try {
        getStorage().setItem(STORAGE_KEY, JSON.stringify(state))
      } catch {
        // The choice still applies until the page reloads.
      }
      listeners.forEach(listener => listener())
    },
  }
}

export const settingsService = createSettingsService(() => window.localStorage)
