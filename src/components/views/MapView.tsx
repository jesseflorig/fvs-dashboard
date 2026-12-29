import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useState } from 'react'
import type { VehicleSnapshot } from '../../types/vehicle'
import { vehicleService } from '../../services/vehicleService'
import { LocationPanel } from '../panels/LocationPanel'
import { SampleNotice } from '../ui/SampleNotice'

export default function MapView() {
  const [vehicle, setVehicle] = useState<VehicleSnapshot | null>(null)

  useEffect(() => {
    vehicleService.getSnapshot().then(setVehicle)
  }, [])

  return (
    <div className="flex h-full flex-col gap-4">
      <SampleNotice>This is not the van’s real location.</SampleNotice>
      <div className="min-h-0 flex-1">{vehicle && <LocationPanel location={vehicle.location} />}</div>
    </div>
  )
}
