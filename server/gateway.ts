import type { GatewayState } from '../src/types/gateway'
import type { HomelabSnapshot } from '../src/types/homelab'
import type { HomeAssistant } from './homeAssistant'
import { LIGHTS, parseChange, readLight, toServiceCall } from './lights.ts'

const REPEAT_MS = 15_000
const MAX_BODY = 1000

const reply = (status: number, message: string) => Response.json({ message }, { status })

interface Sources {
  hass: HomeAssistant
  prometheus: { getSnapshot: () => Promise<HomelabSnapshot> }
  isAllowedOrigin: (origin: string, host: string) => boolean
}

/** Answers the dashboard's requests. Anything not listed here is refused. */
export function createGateway({ hass, prometheus, isAllowedOrigin }: Sources) {
  function read(): GatewayState {
    const state = hass.getState()
    return { lights: Object.fromEntries(Object.entries(LIGHTS).map(([name, id]) => [name, readLight(state, id)])) }
  }

  /** A response that stays open. Repeating the state lets the dashboard notice a dead connection. */
  function events(): Response {
    const encoder = new TextEncoder()
    let end = () => {}
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = () => controller.enqueue(encoder.encode(`data: ${JSON.stringify(read())}\n\n`))
        const unsubscribe = hass.subscribe(send)
        const timer = setInterval(send, REPEAT_MS)
        end = () => {
          unsubscribe()
          clearInterval(timer)
        }
        send()
      },
      cancel: () => end(),
    })
    return new Response(body, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' } })
  }

  async function changeLight(name: string, request: Request): Promise<Response> {
    // Browsers always name the page that sent a command, so other websites cannot control anything.
    if (!isAllowedOrigin(request.headers.get('Origin') ?? '', request.headers.get('Host') ?? '')) {
      return reply(403, 'Not allowed from here')
    }
    if (!Object.hasOwn(LIGHTS, name)) return reply(404, 'Unknown light')
    const text = await request.text()
    let body: unknown
    try {
      body = text.length > MAX_BODY ? null : JSON.parse(text)
    } catch {
      body = null
    }
    const change = parseChange(body)
    if (!change) return reply(400, 'Unexpected values')
    try {
      await hass.callService(toServiceCall(LIGHTS[name], change))
      return new Response(null, { status: 204 })
    } catch (error) {
      console.warn(`The ${name} light did not change: ${(error as Error).message}`)
      return reply(502, 'The light did not change')
    }
  }

  async function homelab(): Promise<Response> {
    try {
      return Response.json(await prometheus.getSnapshot(), { headers: { 'Cache-Control': 'no-store' } })
    } catch (error) {
      console.warn(`No cluster status: ${(error as Error).message}`)
      return reply(502, 'Prometheus did not return usable data')
    }
  }

  return async function handle(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/events' && request.method === 'GET') return events()
    if (pathname === '/api/homelab' && request.method === 'GET') return homelab()
    const light = /^\/api\/lights\/([a-z-]+)$/.exec(pathname)
    if (light && request.method === 'POST') return changeLight(light[1], request)
    return reply(404, 'Not found')
  }
}
