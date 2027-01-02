import { useSyncExternalStore } from 'react'
import { testLightService } from '../../services/testLightService'
import { ColorLightTile, UnavailableLightTile } from '../ui/LightTile'

const PROBLEMS = {
  connecting: 'Connecting…',
  unreachable: 'Can’t reach the light controls. Retrying.',
  refused: 'The dashboard can’t sign in to Home Assistant.',
  offline: 'The light is offline.',
}

/** The first real device. The other lights are still samples. */
export function TestLight() {
  const { status, light, nightMode, failed } = useSyncExternalStore(testLightService.subscribe, testLightService.getState)
  const names = { zone: 'Test light', name: failed ? 'The last change didn’t work' : 'Home Assistant' }

  if (status !== 'ready') {
    return (
      <UnavailableLightTile {...names}>
        <p role="status">{PROBLEMS[status]}</p>
      </UnavailableLightTile>
    )
  }
  return (
    <ColorLightTile
      {...names}
      light={light}
      nightMode={nightMode}
      onToggle={() => testLightService.setLight({ on: !light.on })}
      onBrightness={brightness => testLightService.setLight({ brightness })}
      onColor={color => testLightService.setLight({ color })}
    />
  )
}
