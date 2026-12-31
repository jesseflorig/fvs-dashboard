import { useSyncExternalStore } from 'react'
import type { ScreenShape } from '../types/settings'

const NARROW = window.matchMedia('(width < 40rem)') // below Tailwind's sm
const SHORT = window.matchMedia('(height < 500px)') // matches the short variant in index.css

function subscribe(onChange: () => void): () => void {
  NARROW.addEventListener('change', onChange)
  SHORT.addEventListener('change', onChange)
  return () => {
    NARROW.removeEventListener('change', onChange)
    SHORT.removeEventListener('change', onChange)
  }
}

const getShape = (): ScreenShape => (NARROW.matches ? 'narrow' : SHORT.matches ? 'short' : 'roomy')

/** The shape of the browser window. Updates when it is resized or the device is turned. */
export function useScreenShape(): ScreenShape {
  return useSyncExternalStore(subscribe, getShape)
}
