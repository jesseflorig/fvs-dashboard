import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useState } from 'react'
import type { VehicleSnapshot } from '../../types/vehicle'
import { vehicleService } from '../../services/vehicleService'
import { CityPanel } from '../panels/CityPanel'
import { LocationPanel } from '../panels/LocationPanel'

export default function MapView() {
  const [vehicle, setVehicle] = useState<VehicleSnapshot | null>(null)

  useEffect(() => {
    vehicleService.getSnapshot().then(setVehicle)
  }, [])

  if (!vehicle) return null

  const city = vehicle.location?.label
  if (!city) {
    return <div className="h-full"><LocationPanel location={vehicle.location} /></div>
  }

  return (
    <div className="flex flex-col gap-4 lg:grid lg:h-full lg:grid-cols-4 lg:grid-rows-1">
      <div className="h-[70dvh] lg:col-span-3 lg:h-full">
        <LocationPanel location={vehicle.location} />
      </div>
      <CityPanel city={city} />
    </div>
  )
}
