import type { CameraPreviews, NavPosition, Settings } from '../types/settings'

export const NAV_POSITIONS: readonly NavPosition[] = ['left', 'right', 'top', 'bottom']
export const CAMERA_PREVIEWS: readonly CameraPreviews[] = ['lighter', 'faster']

const STORAGE_KEY = 'fvs-dashboard.settings'
const DEFAULTS: Settings = { navPosition: 'bottom', cameraPreviews: 'lighter' }

function load(getStorage: () => Storage): Settings {
  try {
    const saved = JSON.parse(getStorage().getItem(STORAGE_KEY) ?? '{}') as Partial<Settings> | null
    const navPosition = NAV_POSITIONS.find(position => position === saved?.navPosition)
    const cameraPreviews = CAMERA_PREVIEWS.find(previews => previews === saved?.cameraPreviews)
    return {
      navPosition: navPosition ?? DEFAULTS.navPosition,
      cameraPreviews: cameraPreviews ?? DEFAULTS.cameraPreviews,
    }
  } catch {
    return DEFAULTS // storage is blocked or its contents are unreadable
  }
}

/** Settings for this browser only. Other screens keep their own. */
export function createSettingsService(getStorage: () => Storage) {
  let state = load(getStorage)
  const listeners = new Set<() => void>()

  function update(change: Partial<Settings>): void {
    state = { ...state, ...change }
    try {
      getStorage().setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // The choice still applies until the page reloads.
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
    setNavPosition: (navPosition: NavPosition) => update({ navPosition }),
    setCameraPreviews: (cameraPreviews: CameraPreviews) => update({ cameraPreviews }),
  }
}

export const settingsService = createSettingsService(() => window.localStorage)
