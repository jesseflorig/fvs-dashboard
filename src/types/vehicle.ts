export type Forecast = 'clear' | 'partly-cloudy' | 'cloudy' | 'fog' | 'rain' | 'storm' | 'snow'

export interface VehicleStatus {
  fuelLevel: number | null       // percentage 0–100
  oilLife: number | null         // percentage 0–100 left until the next change, not the oil level
  doorLocked: boolean | null
  vanBattery: number | null      // volts
  houseBattery: number | null    // charge, percentage 0–100
  mileage: number | null         // miles
  interiorTemp: number | null    // °C
  exteriorTemp: number | null    // °C
  forecast: Forecast | null      // today's weather where the van is
}

export interface VehicleLocation {
  latitude: number
  longitude: number
  label: string | null           // city and state, such as "Washington, DC"
}

export interface VehicleSnapshot {
  status: VehicleStatus
  location: VehicleLocation | null
  fetchedAt: string              // ISO 8601
}

export interface StatusThreshold {
  fuelWarningBelow: number       // default: 15 (%)
  oilLifeWarningBelow: number    // default: 10 (%)
  vanBatteryWarningBelow: number // default: 11.8 (V)
  houseBatteryWarningBelow: number // default: 20 (%)
}
