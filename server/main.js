// Runs the gateway by itself, as on the rack. The dev server runs it through vite.config.ts.
import { createServer } from 'node:http'
import { createGateway } from './gateway.ts'
import { createHomeAssistant } from './homeAssistant.ts'
import { LIGHTS } from './lights.ts'
import { toNodeHandler } from './node.js'

const { HASS_TOKEN = '', HASS_URL = 'https://hass.fleet1.lan', DASHBOARD_ORIGIN = 'https://fleet1.lan', PORT = '8081' } = process.env

if (!HASS_TOKEN) console.warn('HASS_TOKEN is not set, so the lights cannot be controlled')
const hass = createHomeAssistant({ url: HASS_URL, token: HASS_TOKEN, entityIds: Object.values(LIGHTS) })
const server = createServer(toNodeHandler(createGateway(hass, origin => origin === DASHBOARD_ORIGIN)))
server.listen(Number(PORT), () => console.log(`Gateway listening on port ${PORT}`))

process.on('SIGTERM', () => {
  hass.stop()
  server.close(() => process.exit()) // without waiting for Home Assistant to say goodbye
  server.closeAllConnections()
})
