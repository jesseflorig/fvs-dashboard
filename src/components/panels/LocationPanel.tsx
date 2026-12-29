import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import Map, {
  Layer, Marker, ScaleControl, type LayerProps, type LngLat, type MapRef,
} from 'react-map-gl/maplibre'
import type { NearbyPlace } from '../../types/city'
import type { Coordinates } from '../../types/map'
import type { VehicleLocation } from '../../types/vehicle'
import { placesService } from '../../services/placesService'
import { compassPoint } from '../../services/compass'
import { Card } from '../ui/Card'
import { Icon } from '../ui/Icon'
import { PlacesPanel } from './PlacesPanel'
import { SunPanel } from './SunPanel'
import { useLongPress } from './useLongPress'

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/fiord'
const ZOOM = 16
const SPOT_ZOOM = 14.5 // wider, so parks and trails fit
const TILT = 45 // degrees

// Heights come with the map data already loaded for MAP_STYLE.
const BUILDINGS: LayerProps = {
  id: 'buildings-3d',
  type: 'fill-extrusion',
  source: 'openmaptiles',
  'source-layer': 'building',
  minzoom: 14,
  filter: ['!=', ['get', 'hide_3d'], true],
  paint: {
    'fill-extrusion-color': '#667085', // gray-500
    'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 0],
    'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
    'fill-extrusion-opacity': 0.8,
  },
}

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

function PlacePin({ name, color = 'fill-warning-700' }: { name: string; color?: string }) {
  return (
    <div className="flex flex-col items-center drop-shadow-lg">
      <span className="max-w-52 truncate rounded-full bg-gray-900 px-2 py-0.5 text-xs font-medium text-white">{name}</span>
      <Icon name="pin" className={`size-7 text-white ${color}`} />
    </div>
  )
}

interface MapButtonProps {
  label: string
  pressed?: boolean
  onClick: () => void
  children: ReactNode
}

function MapButton({ label, pressed, onClick, children }: MapButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={`flex size-11 cursor-pointer items-center justify-center rounded-full sm:size-12 text-white glass hover:bg-gray-700 ${
        pressed ? 'bg-primary-600!' : ''
      }`}
    >
      {children}
    </button>
  )
}

/** A dial that turns with the map and flattens as it tilts. The red end points north. */
function CompassDial({ bearing, pitch }: { bearing: number; pitch: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-8"
      style={{ transform: `rotateX(${pitch}deg) rotateZ(${-bearing}deg)` }}
    >
      <circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12 3.5 15 12H9z" className="fill-error-500" />
      <path d="M12 20.5 9 12h6z" fill="currentColor" />
    </svg>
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
  /** A nearby place to fly to and mark. */
  spot?: NearbyPlace | null
  onLeaveSpot?: () => void
}

export function LocationPanel({ location, spot = null, onLeaveSpot }: LocationPanelProps) {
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
    <Card
      title={location.label ?? 'Location'}
      detail={`${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`}
      action={<MapCredits />}
      className="h-full"
    >
      <VanMap location={location} spot={spot} onLeaveSpot={onLeaveSpot} />
    </Card>
  )
}

interface VanMapProps {
  location: VehicleLocation
  spot: NearbyPlace | null
  onLeaveSpot?: () => void
}

function VanMap({ location, spot, onLeaveSpot }: VanMapProps) {
  const map = useRef<MapRef>(null)
  const places = useSyncExternalStore(placesService.subscribe, placesService.getState)
  const [bearing, setBearing] = useState(0)
  const [pitch, setPitch] = useState(0)
  const level = Math.round(bearing) === 0 && Math.round(pitch) === 0 // north up and flat
  const [showPlaces, setShowPlaces] = useState(false)
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState<Coordinates | null>(null)

  function flyTo({ latitude, longitude }: Coordinates) {
    map.current?.flyTo({ center: [longitude, latitude], zoom: ZOOM })
  }

  useEffect(() => {
    if (spot) map.current?.flyTo({ center: [spot.longitude, spot.latitude], zoom: SPOT_ZOOM })
  }, [spot])

  function returnToVan() {
    flyTo(location)
    onLeaveSpot?.()
  }

  function stopAdding() {
    setAdding(false)
    setDraft(null)
  }

  function togglePlaces() {
    stopAdding()
    setShowPlaces(!showPlaces)
  }

  function draftAt(spot: LngLat) {
    const { lat, lng } = spot.wrap()
    setDraft({ latitude: lat, longitude: lng })
  }

  const longPress = useLongPress((x, y) => {
    if (!map.current) return
    setShowPlaces(true)
    setAdding(true)
    draftAt(map.current.unproject([x, y]))
  })

  function savePlace(name: string) {
    if (draft) placesService.add(name, draft)
    stopAdding()
  }

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl">
      <div className="h-full" {...longPress}>
        <Map
          ref={map}
          initialViewState={{
            longitude: location.longitude,
            latitude: location.latitude,
            zoom: ZOOM,
          }}
          style={{ width: '100%', height: '100%' }}
          mapStyle={MAP_STYLE}
          attributionControl={false}
          cursor={adding ? 'crosshair' : undefined}
          onClick={event => adding && draftAt(event.lngLat)}
          onRotate={event => setBearing(event.viewState.bearing)}
          onPitch={event => setPitch(event.viewState.pitch)}
        >
          {pitch > 0 && <Layer {...BUILDINGS} />}
          <ScaleControl
            unit="imperial"
            position="bottom-left"
            style={{ background: 'rgb(16 24 40 / 0.6)', borderColor: 'white', color: 'white' }}
          />
          {places.map(place => (
            <Marker key={place.id} longitude={place.longitude} latitude={place.latitude} anchor="bottom">
              <PlacePin name={place.name} />
            </Marker>
          ))}
          {spot && (
            <Marker longitude={spot.longitude} latitude={spot.latitude} anchor="bottom">
              <PlacePin name={spot.title} color="fill-success-700" />
            </Marker>
          )}
          {draft && (
            <Marker longitude={draft.longitude} latitude={draft.latitude} anchor="bottom">
              <PlacePin name="New place" />
            </Marker>
          )}
          <Marker longitude={location.longitude} latitude={location.latitude} anchor="bottom">
            <VanPin />
          </Marker>
        </Map>
      </div>
      {/* The gaps between the panels let touches through to the map. */}
      <div className="pointer-events-none absolute inset-3 flex flex-col items-start justify-between gap-3 *:pointer-events-auto max-sm:bottom-10 sm:flex-row">
        {/* Phones have room for the sun or the places, not both. */}
        <div className={`max-sm:order-last ${showPlaces ? 'max-sm:hidden' : ''}`}>
          <SunPanel location={location} />
        </div>
        <div className="pointer-events-none! flex max-h-full flex-col-reverse gap-3 *:pointer-events-auto max-sm:w-full sm:flex-row sm:items-start">
          {showPlaces && (
            <PlacesPanel
              places={places}
              from={location}
              draft={draft}
              adding={adding}
              onStartAdding={() => setAdding(true)}
              onCancelAdding={stopAdding}
              onSave={savePlace}
              onShow={flyTo}
              onRemove={placesService.remove}
            />
          )}
          <div className="flex shrink-0 flex-wrap gap-1 sm:flex-col sm:gap-2">
            <MapButton label="Center on the van" onClick={returnToVan}>
              <Icon name="recenter" />
            </MapButton>
            <MapButton
              label={`${level ? 'Tilt the map' : 'Reset rotation and tilt'}. Facing ${compassPoint(bearing)}, tilted ${Math.round(pitch)}°`}
              onClick={() => map.current?.easeTo({ bearing: 0, pitch: level ? TILT : 0 })}
            >
              <CompassDial bearing={bearing} pitch={pitch} />
            </MapButton>
            <MapButton label="Saved places" pressed={showPlaces} onClick={togglePlaces}>
              <Icon name="pin" />
            </MapButton>
          </div>
        </div>
      </div>
    </div>
  )
}
