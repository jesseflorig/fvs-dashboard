// Runs the gateway by itself, as on the rack. The dev server runs it through vite.config.ts.
import { createServer } from 'node:http'
import { createGateway } from './gateway.ts'
import { createHomeAssistant } from './homeAssistant.ts'
import { LIGHTS } from './lights.ts'
import { toNodeHandler } from './node.js'
import { createPrometheus } from './prometheus.ts'

const {
  HASS_TOKEN = '',
  HASS_URL = 'https://hass.fleet1.lan',
  PROMETHEUS_URL = 'https://prometheus.fleet1.lan',
  DASHBOARD_ORIGIN = 'https://fleet1.lan',
  PORT = '8081',
} = process.env

if (!HASS_TOKEN) console.warn('HASS_TOKEN is not set, so the lights cannot be controlled')
const hass = createHomeAssistant({ url: HASS_URL, token: HASS_TOKEN, entityIds: Object.values(LIGHTS) })
const prometheus = createPrometheus({ url: PROMETHEUS_URL })
// Keep the two sites isolated even when both point to this gateway.
const isAllowedOrigin = (origin, host) =>
  origin === `https://${host}` && (origin === DASHBOARD_ORIGIN || origin === 'https://fleet1.cloud')
const server = createServer(toNodeHandler(createGateway({ hass, prometheus, isAllowedOrigin })))
server.listen(Number(PORT), () => console.log(`Gateway listening on port ${PORT}`))

process.on('SIGTERM', () => {
  hass.stop()
  server.close(() => process.exit()) // without waiting for Home Assistant to say goodbye
  server.closeAllConnections()
})
