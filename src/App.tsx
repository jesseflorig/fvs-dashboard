import { lazy, Suspense, useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { Dock, type ViewId } from './components/shell/Dock'
import { StatusBar } from './components/shell/StatusBar'
import { WaveBackground } from './components/shell/WaveBackground'
import { SampleNotice } from './components/ui/SampleNotice'
import { CamerasView } from './components/views/CamerasView'
import { HomelabView } from './components/views/HomelabView'
import { SettingsView } from './components/views/SettingsView'
import { VanView } from './components/views/VanView'
import { useScreenShape } from './hooks/useScreenShape'
import { fitNavPosition, settingsService } from './services/settingsService'
import { vanControlService } from './services/vanControlService'
import type { NavPosition } from './types/settings'

const MapView = lazy(() => import('./components/views/MapView'))

const TITLES: Record<ViewId, string> = {
  van: 'Fleet 1',
  homelab: 'Vanlab',
  cameras: 'Cameras',
  map: 'Map',
  settings: 'Settings',
}

// The dock comes first in the page, so these place it on each side.
const LAYOUTS: Record<NavPosition, string> = {
  left: 'flex-row',
  right: 'flex-row-reverse',
  top: 'flex-col',
  bottom: 'flex-col-reverse',
}

function viewFromHash(): ViewId {
  const id = window.location.hash.slice(1)
  return Object.keys(TITLES).includes(id) ? (id as ViewId) : 'van'
}

export function App() {
  const [view, setView] = useState(viewFromHash)
  const settings = useSyncExternalStore(settingsService.subscribe, settingsService.getState)
  const navPosition = fitNavPosition(settings.navPosition, useScreenShape())

  useEffect(() => {
    const onHashChange = () => setView(viewFromHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return (
    <div
      className={`relative isolate flex h-dvh bg-gray-950 ${LAYOUTS[navPosition]}`}
      style={{ '--glass-clarity': settings.glassClarity / 100 } as CSSProperties}
    >
      <WaveBackground />
      <Dock active={view} position={navPosition} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <StatusBar title={TITLES[view]}>
          {view === 'van' && !vanControlService.connected && (
            <SampleNotice>These controls do not operate the van yet.</SampleNotice>
          )}
          {view === 'map' && <SampleNotice>This is not the van’s real location.</SampleNotice>}
        </StatusBar>
        <main key={view} className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-2">
          {view === 'van' && <VanView />}
          {view === 'homelab' && <HomelabView />}
          {view === 'cameras' && <CamerasView />}
          {view === 'map' && (
            <Suspense fallback={<p className="text-gray-300">Loading map…</p>}>
              <MapView />
            </Suspense>
          )}
          {view === 'settings' && <SettingsView />}
        </main>
      </div>
    </div>
  )
}
