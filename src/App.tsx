import { lazy, Suspense, useEffect, useState } from 'react'
import { Dock, type ViewId } from './components/shell/Dock'
import { StatusBar } from './components/shell/StatusBar'
import { SampleNotice } from './components/ui/SampleNotice'
import { CamerasView } from './components/views/CamerasView'
import { HomelabView } from './components/views/HomelabView'
import { VanView } from './components/views/VanView'
import { vanControlService } from './services/vanControlService'

const MapView = lazy(() => import('./components/views/MapView'))

const TITLES: Record<ViewId, string> = { van: 'Fleet 1', homelab: 'Vanlab', cameras: 'Cameras', map: 'Map' }

function viewFromHash(): ViewId {
  const id = window.location.hash.slice(1)
  return id === 'homelab' || id === 'cameras' || id === 'map' ? id : 'van'
}

export function App() {
  const [view, setView] = useState(viewFromHash)

  useEffect(() => {
    const onHashChange = () => setView(viewFromHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return (
    <div className="flex h-dvh flex-col bg-black landscape:flex-row">
      <Dock active={view} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-gray-950">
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
            <Suspense fallback={<p className="text-gray-400">Loading map…</p>}>
              <MapView />
            </Suspense>
          )}
        </main>
      </div>
    </div>
  )
}
