import type { VanControls } from '../types/controls'

// Zones follow the Fleet1 automation design notes.
export const sampleControls: VanControls = {
  lights: [
    { id: 'cab', name: 'Shelf & footwells', zone: 'Cab', on: false, brightness: 40, tone: 'warm' },
    { id: 'office', name: 'Overhead', zone: 'Office', on: true, brightness: 70, tone: 'warm' },
    { id: 'kitchen', name: 'Door & hall', zone: 'Kitchen', on: true, brightness: 85, tone: 'warm' },
    { id: 'bedroom', name: 'Bedroom', zone: 'Bedroom', on: false, brightness: 30, tone: 'warm' },
    { id: 'bathroom', name: 'Bathroom', zone: 'Bathroom', on: false, brightness: 60, tone: 'warm' },
    { id: 'garage', name: 'Garage', zone: 'Garage', on: false, brightness: 100, tone: 'warm' },
  ],
  nightMode: false,
  climate: { mode: 'heat', targetF: 68 },
  doorLocked: true,
}
