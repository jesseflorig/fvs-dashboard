import type { GatewayState, LightChange, LightReport } from '../types/gateway'

const SILENCE_MS = 40_000 // the gateway repeats itself every 15 seconds
const COMMAND_MS = 15_000
const MAX_RETRY_MS = 30_000

interface Connections {
  openEvents: () => EventSource
  fetch: typeof fetch
}

/** Live data from the gateway. Stays connected only while something is listening. */
export function createGatewayService({ openEvents, fetch }: Connections) {
  const listeners = new Set<() => void>()
  let status: 'connecting' | 'connected' | 'unreachable' = 'connecting'
  let state: GatewayState = { lights: {} }
  let source: EventSource | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let retryMs = 1000

  const notify = () => listeners.forEach(listener => listener())

  function close() {
    clearTimeout(timer)
    source?.close()
    source = null
  }

  function retryLater() {
    close()
    status = 'unreachable'
    timer = setTimeout(open, retryMs)
    retryMs = Math.min(retryMs * 2, MAX_RETRY_MS)
    notify()
  }

  function open() {
    close()
    source = openEvents()
    timer = setTimeout(retryLater, SILENCE_MS)
    source.onerror = retryLater
    source.onmessage = event => {
      clearTimeout(timer)
      timer = setTimeout(retryLater, SILENCE_MS)
      retryMs = 1000
      status = 'connected'
      state = JSON.parse(String(event.data)) as GatewayState
      notify()
    }
  }

  return {
    getLight(name: string): LightReport {
      return status === 'connected' ? (state.lights[name] ?? { status: 'offline' }) : { status }
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      if (listeners.size === 1) {
        status = 'connecting'
        open()
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) close()
      }
    },
    async changeLight(name: string, change: LightChange): Promise<void> {
      const response = await fetch(`/api/lights/${name}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(change),
        signal: AbortSignal.timeout(COMMAND_MS),
      })
      if (!response.ok) throw new Error(`The gateway returned HTTP ${response.status}`)
    },
    /** Tries again right away, for when a phone unlocks or finds signal. */
    wake() {
      if (listeners.size > 0 && status === 'unreachable') open()
    },
  }
}

export const gatewayService = createGatewayService({
  openEvents: () => new EventSource('/api/events'),
  fetch: (...request) => fetch(...request),
})

if (typeof window !== 'undefined') {
  window.addEventListener('online', gatewayService.wake)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') gatewayService.wake()
  })
}
