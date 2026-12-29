import type { Camera } from '../types/camera'

const FRIGATE_URL = 'https://frigate.fleet1.lan'

// Listed here because Frigate does not let other sites read its camera list. Showing its
// pictures is allowed. The order matches the van seen from above, facing forward.
const CAMERAS: Camera[] = [
  { id: 'fleet1-front-driver', name: 'Front Driver' },
  { id: 'fleet1-front-passenger', name: 'Front Passenger' },
  { id: 'fleet1-rear-driver', name: 'Rear Driver' },
  { id: 'fleet1-rear-passenger', name: 'Rear Passenger' },
]

export const cameraService = {
  getCameras(): Camera[] {
    return CAMERAS
  },

  /** Address of the camera's newest picture. The time makes the browser load it again. */
  frameUrl(id: string, now = Date.now()): string {
    return `${FRIGATE_URL}/api/${encodeURIComponent(id)}/latest.jpg?h=480&t=${now}`
  },
}
