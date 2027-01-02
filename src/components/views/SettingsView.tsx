import { useSyncExternalStore } from 'react'
import { useScreenShape } from '../../hooks/useScreenShape'
import type { CameraPreviews, NavPosition, ScreenShape } from '../../types/settings'
import { CAMERA_PREVIEWS, FITTING_POSITIONS, fitNavPosition, NAV_POSITIONS, settingsService } from '../../services/settingsService'
import { Card } from '../ui/Card'
import { SegmentedControl } from '../ui/SegmentedControl'

const NAV_LABELS: Record<NavPosition, string> = { left: 'Left', right: 'Right', top: 'Top', bottom: 'Bottom' }
const NAV_NOTES: Record<ScreenShape, string> = {
  narrow: 'Left and right need a wider screen. ',
  short: 'Top and bottom need a taller screen. ',
  roomy: '',
}

const PREVIEW_LABELS: Record<CameraPreviews, string> = { lighter: 'Lighter', faster: 'Faster' }
const PREVIEW_OPTIONS = CAMERA_PREVIEWS.map(id => ({ id, label: PREVIEW_LABELS[id] }))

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
        <p className="mt-2 pl-1 text-sm text-gray-300">{NAV_NOTES[shape]}Saved in this browser only.</p>
      </Card>
      <Card title="Camera previews">
        <SegmentedControl
          label="Camera previews"
          options={PREVIEW_OPTIONS}
          value={cameraPreviews}
          onChange={settingsService.setCameraPreviews}
        />
        <p className="mt-2 pl-1 text-sm text-gray-300">
          Lighter uses much less data. Faster is sharper and smoother. Saved in this browser only.
        </p>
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
        <p className="mt-2 pl-1 text-sm text-gray-300">
          <span className="hidden [@media(prefers-reduced-transparency:reduce)]:inline">
            This device is set to reduce transparency, so the glass stays solid.{' '}
          </span>
          Saved in this browser only.
        </p>
      </Card>
    </div>
  )
}
