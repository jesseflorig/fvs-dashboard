import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState } from 'react'
import type { NearbyPlace } from '../../types/city'
import type { VehicleSnapshot } from '../../types/vehicle'
import { vehicleService } from '../../services/vehicleService'
import { CityPanel } from '../panels/CityPanel'
import { LocationPanel } from '../panels/LocationPanel'

export default function MapView() {
  const [vehicle, setVehicle] = useState<VehicleSnapshot | null>(null)
  const [shown, setShown] = useState<NearbyPlace | null>(null)
  const mapArea = useRef<HTMLDivElement>(null)

  useEffect(() => {
    vehicleService.getSnapshot().then(setVehicle)
  }, [])

  if (!vehicle) return null

  function show(place: NearbyPlace) {
    setShown({ ...place }) // a new object, so choosing the same place again flies back to it
    // On phones the map is above the city card.
    mapArea.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  const { location } = vehicle
  const city = location?.label
  if (!city) {
    return <div className="h-full"><LocationPanel location={location} /></div>
  }

  return (
    <div className="flex flex-col gap-4 lg:grid lg:h-full lg:grid-cols-4 lg:grid-rows-1">
      {/* Swiping the map pans it, so on phones the city card must stay in view to scroll the page. */}
      <div ref={mapArea} className="h-[45dvh] min-h-60 shrink-0 lg:col-span-3 lg:h-full lg:min-h-0">
        <LocationPanel location={location} spot={shown} onLeaveSpot={() => setShown(null)} />
      </div>
      <CityPanel city={city} from={location} shown={shown} onShow={show} />
    </div>
  )
}
