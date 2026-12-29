import type { VehicleSnapshot } from '../types/vehicle'

export const normalStateFixture: VehicleSnapshot = {
  status: {
    fuelLevel: 72,
    oilLevel: 'OK',
    doorLocked: true,
    batteryVoltage: 12.6,
    mileage: 48320,
    interiorTemp: 21,
    exteriorTemp: 14,
    forecast: 'partly-cloudy',
  },
  location: {
    latitude: 38.910057,
    longitude: -77.030905,
    label: 'Washington, DC',
  },
  fetchedAt: new Date().toISOString(),
}

export const warningStateFixture: VehicleSnapshot = {
  status: {
    fuelLevel: 8,
    oilLevel: 'Low',
    doorLocked: false,
    batteryVoltage: 11.2,
    mileage: 48320,
    interiorTemp: 19,
    exteriorTemp: 9,
    forecast: 'rain',
  },
  location: {
    latitude: 38.910057,
    longitude: -77.030905,
    label: 'Washington, DC',
  },
  fetchedAt: new Date().toISOString(),
}
