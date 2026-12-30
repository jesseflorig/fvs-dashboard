import { useSyncExternalStore } from 'react'
import type { CameraPreviews, NavPosition } from '../../types/settings'
import { CAMERA_PREVIEWS, NAV_POSITIONS, settingsService } from '../../services/settingsService'
import { Card } from '../ui/Card'
import { SegmentedControl } from '../ui/SegmentedControl'

const NAV_LABELS: Record<NavPosition, string> = { left: 'Left', right: 'Right', top: 'Top', bottom: 'Bottom' }
const NAV_OPTIONS = NAV_POSITIONS.map(id => ({ id, label: NAV_LABELS[id] }))

const PREVIEW_LABELS: Record<CameraPreviews, string> = { lighter: 'Lighter', faster: 'Faster' }
const PREVIEW_OPTIONS = CAMERA_PREVIEWS.map(id => ({ id, label: PREVIEW_LABELS[id] }))

export function SettingsView() {
  const { navPosition, cameraPreviews } = useSyncExternalStore(settingsService.subscribe, settingsService.getState)

  return (
    <div className="max-w-xl space-y-4">
      <Card title="Navigation bar">
        <SegmentedControl
          label="Navigation bar position"
          options={NAV_OPTIONS}
          value={navPosition}
          onChange={settingsService.setNavPosition}
        />
        <p className="mt-2 pl-1 text-sm text-gray-300">Saved in this browser only.</p>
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
    </div>
  )
}
