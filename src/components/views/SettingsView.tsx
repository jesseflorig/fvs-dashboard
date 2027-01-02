import { useSyncExternalStore } from 'react'
import { useScreenShape } from '../../hooks/useScreenShape'
import type { HomeAssistantStatus } from '../../types/homeAssistant'
import type { CameraPreviews, NavPosition, ScreenShape } from '../../types/settings'
import { homeAssistant } from '../../services/homeAssistantService'
import { CAMERA_PREVIEWS, FITTING_POSITIONS, fitNavPosition, NAV_POSITIONS, settingsService } from '../../services/settingsService'
import { Card } from '../ui/Card'
import { SegmentedControl } from '../ui/SegmentedControl'
import { StatusLabel, type StatusTone } from '../ui/StatusLabel'

const NAV_LABELS: Record<NavPosition, string> = { left: 'Left', right: 'Right', top: 'Top', bottom: 'Bottom' }
const NAV_NOTES: Record<ScreenShape, string> = {
  narrow: 'Left and right need a wider screen.',
  short: 'Top and bottom need a taller screen.',
  roomy: '',
}

const PREVIEW_LABELS: Record<CameraPreviews, string> = { lighter: 'Lighter', faster: 'Faster' }
const PREVIEW_OPTIONS = CAMERA_PREVIEWS.map(id => ({ id, label: PREVIEW_LABELS[id] }))

const CONNECTIONS: Record<HomeAssistantStatus, { tone: StatusTone; label: string }> = {
  'signed-out': { tone: 'neutral', label: 'Signed out' },
  connecting: { tone: 'neutral', label: 'Connecting' },
  connected: { tone: 'good', label: 'Connected' },
  unreachable: { tone: 'bad', label: 'Can’t connect' },
}

function HomeAssistantCard() {
  const { status } = useSyncExternalStore(homeAssistant.subscribe, homeAssistant.getState)
  const signedOut = status === 'signed-out'
  const { tone, label } = CONNECTIONS[status]

  function signOut() {
    // This browser forgets the sign-in either way.
    homeAssistant.signOut().catch(() => console.warn('Home Assistant was not told about the sign-out'))
  }

  return (
    <Card title="Home Assistant" action={<StatusLabel tone={tone}>{label}</StatusLabel>}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <p className="min-w-0 flex-1 text-sm text-gray-300">Controls the test light from this browser.</p>
        <button type="button" onClick={signedOut ? homeAssistant.signIn : signOut}
          className="min-h-11 cursor-pointer rounded-full glass-tile px-5 font-medium text-white hover:bg-white/15">
          {signedOut ? 'Sign in' : 'Sign out'}
        </button>
      </div>
    </Card>
  )
}

export function SettingsView() {
  const { navPosition, cameraPreviews, glassClarity } = useSyncExternalStore(settingsService.subscribe, settingsService.getState)
  const shape = useScreenShape()
  const navOptions = NAV_POSITIONS.filter(id => FITTING_POSITIONS[shape].includes(id)).map(id => ({ id, label: NAV_LABELS[id] }))

  return (
    <div className="max-w-xl space-y-4">
      <Card title="Navigation bar">
        <SegmentedControl
          label="Navigation bar position"
          options={navOptions}
          value={fitNavPosition(navPosition, shape)}
          onChange={settingsService.setNavPosition}
        />
        {NAV_NOTES[shape] && <p className="mt-2 pl-1 text-sm text-gray-300">{NAV_NOTES[shape]}</p>}
      </Card>
      <Card title="Glass clarity">
        <div className="flex items-center gap-3 px-1 text-sm text-gray-300">
          <span aria-hidden="true">Clear</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={100 - glassClarity}
            aria-label="Glass clarity"
            aria-valuetext={`${glassClarity}% clear`}
            onChange={event => settingsService.setGlassClarity(100 - Number(event.target.value))}
            className="h-11 min-w-0 flex-1 cursor-pointer accent-white"
          />
          <span aria-hidden="true">Frosted</span>
        </div>
        <p className="mt-2 hidden pl-1 text-sm text-gray-300 [@media(prefers-reduced-transparency:reduce)]:block">
          This device is set to reduce transparency, so the glass stays solid.
        </p>
      </Card>
      <Card title="Camera previews">
        <SegmentedControl
          label="Camera previews"
          options={PREVIEW_OPTIONS}
          value={cameraPreviews}
          onChange={settingsService.setCameraPreviews}
        />
        <p className="mt-2 pl-1 text-sm text-gray-300">
          Lighter uses much less data. Faster is sharper and smoother.
        </p>
      </Card>
      <HomeAssistantCard />
      <p className="px-4 text-sm text-gray-300">Settings are saved in this browser only.</p>
    </div>
  )
}
