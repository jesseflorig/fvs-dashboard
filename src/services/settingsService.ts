import type { CameraPreviews, NavPosition, ScreenShape, Settings } from '../types/settings'

export const NAV_POSITIONS: readonly NavPosition[] = ['left', 'right', 'top', 'bottom']

/** The sides where the navigation bar fits. The first is used when the saved side does not. */
export const FITTING_POSITIONS: Record<ScreenShape, readonly NavPosition[]> = {
  narrow: ['bottom', 'top'],
  short: ['left', 'right'],
  roomy: NAV_POSITIONS,
}

/** Where to show the bar on this screen. The saved side is kept for when it fits again. */
export function fitNavPosition(saved: NavPosition, shape: ScreenShape): NavPosition {
  const fitting = FITTING_POSITIONS[shape]
  return fitting.includes(saved) ? saved : fitting[0]
}

export const CAMERA_PREVIEWS: readonly CameraPreviews[] = ['lighter', 'faster']

const STORAGE_KEY = 'fvs-dashboard.settings'
const DEFAULTS: Settings = { navPosition: 'bottom', cameraPreviews: 'lighter', glassClarity: 50 }

const isClarity = (value: unknown): value is number =>
  typeof value === 'number' && value >= 0 && value <= 100

function load(getStorage: () => Storage): Settings {
  try {
    const saved = JSON.parse(getStorage().getItem(STORAGE_KEY) ?? '{}') as Partial<Settings> | null
    const navPosition = NAV_POSITIONS.find(position => position === saved?.navPosition)
    const cameraPreviews = CAMERA_PREVIEWS.find(previews => previews === saved?.cameraPreviews)
    return {
      navPosition: navPosition ?? DEFAULTS.navPosition,
      cameraPreviews: cameraPreviews ?? DEFAULTS.cameraPreviews,
      glassClarity: isClarity(saved?.glassClarity) ? saved.glassClarity : DEFAULTS.glassClarity,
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
    setGlassClarity: (glassClarity: number) => update({ glassClarity }),
  }
}

export const settingsService = createSettingsService(() => window.localStorage)
