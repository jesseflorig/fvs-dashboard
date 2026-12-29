import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useState } from 'react'
import type { VehicleSnapshot } from '../../types/vehicle'
import { vehicleService } from '../../services/vehicleService'
import { LocationPanel } from '../panels/LocationPanel'

export default function MapView() {
  const [vehicle, setVehicle] = useState<VehicleSnapshot | null>(null)

  useEffect(() => {
    vehicleService.getSnapshot().then(setVehicle)
  }, [])

  return (
    <div className="h-full">{vehicle && <LocationPanel location={vehicle.location} />}</div>
  )
}
