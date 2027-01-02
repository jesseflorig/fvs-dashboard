import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createGateway } from './server/gateway.ts'
import { createHomeAssistant } from './server/homeAssistant.ts'
import { LIGHTS } from './server/lights.ts'
import { toNodeHandler } from './server/node.js'
import { createPrometheus } from './server/prometheus.ts'

/** Runs the gateway inside the dev server, with the token from .env.local. */
function gateway(): Plugin {
  return {
    name: 'gateway',
    configureServer(server) {
      const { HASS_TOKEN = '', HASS_URL = 'https://hass.fleet1.lan' } = loadEnv(server.config.mode, server.config.envDir, 'HASS_')
      if (!HASS_TOKEN) server.config.logger.warn('HASS_TOKEN is not set in .env.local, so the lights cannot be controlled')
      const hass = createHomeAssistant({ url: HASS_URL, token: HASS_TOKEN, entityIds: Object.values(LIGHTS) })
      const prometheus = createPrometheus({ url: 'https://prometheus.fleet1.lan' })
      const isAllowedOrigin = (origin: string) => /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
      const handle = toNodeHandler(createGateway({ hass, prometheus, isAllowedOrigin }))
      server.middlewares.use((req, res, next) => {
        if ((req as { url?: string }).url?.startsWith('/api/')) handle(req, res)
        else next()
      })
      const close = server.close
      server.close = () => {
        hass.stop()
        return close()
      }
    },
  }
}

/** Home Assistant tokens have this shape. Anything in the site can be read by everyone who opens it. */
const TOKEN = /eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/

function refuseTokens(): Plugin {
  return {
    name: 'refuse-tokens',
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        const text = file.type === 'chunk' ? file.code : String(file.source)
        if (TOKEN.test(text)) this.error(`${file.fileName} contains an access token`)
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), gateway(), refuseTokens()],
})
