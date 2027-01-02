import { useSyncExternalStore } from 'react'
import { homeAssistant } from '../../services/homeAssistantService'
import { testLightService } from '../../services/testLightService'
import { ColorLightTile, UnavailableLightTile } from '../ui/LightTile'

const PROBLEMS = {
  connecting: 'Connecting to Home Assistant…',
  unreachable: 'Can’t reach Home Assistant. Retrying.',
  offline: 'The light is offline.',
}

/** The first real device. The other lights are still samples. */
export function TestLight() {
  const { status, light, nightMode, failed } = useSyncExternalStore(testLightService.subscribe, testLightService.getState)
  const names = { zone: 'Test light', name: failed ? 'The last change didn’t work' : 'Home Assistant' }

  if (status !== 'ready') {
    return (
      <UnavailableLightTile {...names}>
        {status === 'signed-out' ? (
          <button type="button" onClick={homeAssistant.signIn}
            className="min-h-11 cursor-pointer rounded-full glass-tile px-5 font-medium text-white hover:bg-white/15">
            Sign in to control it
          </button>
        ) : (
          <p role="status">{PROBLEMS[status]}</p>
        )}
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
