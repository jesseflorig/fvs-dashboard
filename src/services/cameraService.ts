import type { Camera } from '../types/camera'
import type { CameraPreviews } from '../types/settings'

const FRIGATE_URL = 'https://frigate.fleet1.lan'
const HOME_ASSISTANT_URL = 'https://hass.fleet1.lan'

// Listed here because Frigate does not let other sites read its camera list. Showing its
// pictures is allowed. The order matches the van seen from above, facing forward.
const CAMERAS: Camera[] = [
  { id: 'fleet1-front-driver', name: 'Front Driver' },
  { id: 'fleet1-front-passenger', name: 'Front Passenger' },
  { id: 'fleet1-rear-driver', name: 'Rear Driver' },
  { id: 'fleet1-rear-passenger', name: 'Rear Passenger' },
]

// Use the full name height. Frigate accepts the short name h but still sends 480 lines.
const PICTURE: Record<CameraPreviews, string> = {
  lighter: 'height=240&quality=55',
  faster: 'height=480',
}

export const cameraService = {
  getCameras(): Camera[] {
    return CAMERAS
  },

  /** Address of the camera's newest picture. The time makes the browser load it again. */
  frameUrl(id: string, previews: CameraPreviews, now = Date.now()): string {
    return `${FRIGATE_URL}/api/${encodeURIComponent(id)}/latest.jpg?${PICTURE[previews]}&t=${now}`
  },

  /** Opens the camera's live feed in Home Assistant, which names it with underscores. */
  homeAssistantUrl(id: string): string {
    return `${HOME_ASSISTANT_URL}/?more-info-entity-id=camera.${id.replace(/-/g, '_')}`
  },
}
