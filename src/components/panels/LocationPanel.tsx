import { useRef } from 'react'
import Map, { Marker, type MapSourceDataEvent } from 'react-map-gl/maplibre'
import type { VehicleLocation } from '../../types/vehicle'
import { Icon } from '../ui/Icon'

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/fiord'

function isValidCoordinate(lat: number, lng: number): boolean {
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

function VanPin() {
  return (
    <div className="flex flex-col items-center drop-shadow-lg">
      <span className="flex size-12 items-center justify-center rounded-full border-2 border-white bg-primary-600 text-white">
        <Icon name="van" className="size-7" />
      </span>
      {/* The tip marks the exact spot. */}
      <span className="-mt-0.5 border-x-8 border-t-10 border-x-transparent border-t-white" />
    </div>
  )
}

interface LocationPanelProps {
  location: VehicleLocation | null
}

export function LocationPanel({ location }: LocationPanelProps) {
  const creditsCollapsed = useRef(false)

  // MapLibre always opens the map credits first and has no option to start collapsed.
  // Close them once, when they first appear, so the info button works normally afterwards.
  function collapseCredits({ target }: MapSourceDataEvent) {
    if (creditsCollapsed.current) return
    const credits = target.getContainer().querySelector('.maplibregl-compact-show')
    if (!credits) return
    credits.classList.remove('maplibregl-compact-show')
    creditsCollapsed.current = true
  }

  const isValid =
    location !== null && isValidCoordinate(location.latitude, location.longitude)

  if (!isValid) {
    return (
      <div className="h-full rounded-3xl bg-gray-900 flex items-center justify-center">
        <span className="text-sm text-gray-400">Location unavailable</span>
      </div>
    )
  }

  return (
    <div className="h-full overflow-hidden rounded-3xl">
      <Map
        initialViewState={{
          longitude: location.longitude,
          latitude: location.latitude,
          zoom: 16,
        }}
        style={{ width: '100%', height: '100%' }}
        mapStyle={MAP_STYLE}
        attributionControl={{ compact: true }}
        onSourceData={collapseCredits}
      >
        <Marker
          longitude={location.longitude}
          latitude={location.latitude}
          anchor="bottom"
        >
          <VanPin />
        </Marker>
      </Map>
    </div>
  )
}
