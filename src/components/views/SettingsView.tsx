import { useSyncExternalStore } from 'react'
import type { NavPosition } from '../../types/settings'
import { NAV_POSITIONS, settingsService } from '../../services/settingsService'
import { Card } from '../ui/Card'
import { SegmentedControl } from '../ui/SegmentedControl'

const LABELS: Record<NavPosition, string> = { left: 'Left', right: 'Right', top: 'Top', bottom: 'Bottom' }
const OPTIONS = NAV_POSITIONS.map(id => ({ id, label: LABELS[id] }))

export function SettingsView() {
  const { navPosition } = useSyncExternalStore(settingsService.subscribe, settingsService.getState)

  return (
    <Card title="Navigation bar" className="max-w-xl">
      <SegmentedControl
        label="Navigation bar position"
        options={OPTIONS}
        value={navPosition}
        onChange={settingsService.setNavPosition}
      />
      <p className="mt-2 pl-1 text-sm text-gray-300">Saved in this browser only.</p>
    </Card>
  )
}
