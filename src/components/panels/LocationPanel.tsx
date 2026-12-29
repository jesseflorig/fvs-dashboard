import { useState } from 'react'
import Map, { Marker } from 'react-map-gl/maplibre'
import type { VehicleLocation } from '../../types/vehicle'
import { Card } from '../ui/Card'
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

const CREDITS = [
  { name: 'OpenFreeMap', url: 'https://openfreemap.org' },
  { name: '© OpenMapTiles', url: 'https://www.openmaptiles.org/' },
  { name: '© OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' },
]

/** The map data licenses require these credits, so keep them reachable from the map. */
function MapCredits() {
  const [open, setOpen] = useState(false)

  return (
    <div className="flex flex-row-reverse items-start gap-3 pr-1">
      {/* The padding makes the small icon easy to tap without making the header taller. */}
      <button
        type="button"
        aria-label="Map credits"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`relative -m-3 cursor-pointer p-3 hover:text-white ${open ? 'text-white' : 'text-gray-500'}`}
      >
        <Icon name="info" className="size-5" />
      </button>
      {open && (
        <p className="flex flex-wrap justify-end gap-x-2 text-xs leading-5 text-gray-300">
          {CREDITS.map(({ name, url }) => (
            <a key={url} href={url} target="_blank" rel="noreferrer" className="hover:text-white">{name}</a>
          ))}
        </p>
      )}
    </div>
  )
}

interface LocationPanelProps {
  location: VehicleLocation | null
}

export function LocationPanel({ location }: LocationPanelProps) {
  const isValid =
    location !== null && isValidCoordinate(location.latitude, location.longitude)

  if (!isValid) {
    return (
      <Card title="Location" className="h-full">
        <p className="flex flex-1 items-center justify-center text-sm text-gray-300">Location unavailable</p>
      </Card>
    )
  }

  return (
    <Card title={location.label ?? 'Location'} action={<MapCredits />} className="h-full">
      <div className="min-h-0 flex-1 overflow-hidden rounded-2xl">
        <Map
          initialViewState={{
            longitude: location.longitude,
            latitude: location.latitude,
            zoom: 16,
          }}
          style={{ width: '100%', height: '100%' }}
          mapStyle={MAP_STYLE}
          attributionControl={false}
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
    </Card>
  )
}
