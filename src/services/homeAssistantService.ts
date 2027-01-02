import type { Entity, HomeAssistant, HomeAssistantState, ServiceCall } from '../types/homeAssistant'
import { HOME_ASSISTANT_URL, TEST_LIGHT_ID } from '../data/home-assistant.ts'
import { createHomeAssistantAuth, SignedOutError, type HomeAssistantAuth } from './homeAssistantAuth.ts'

const PING_MS = 30_000
const REPLY_MS = 10_000
const MAX_RETRY_MS = 30_000

/** Home Assistant shortens these names: s is state, a is attributes, + is changed and - is removed. */
interface EntityEvent {
  a?: Record<string, { s: string; a: Record<string, unknown> }>
  c?: Record<string, { '+'?: { s?: string; a?: Record<string, unknown> }; '-'?: { a?: string[] } }>
  r?: string[]
}

interface Message {
  id?: number
  type: string
  success?: boolean
  error?: { message: string }
  event?: EntityEvent
}

interface Waiting {
  resolve: () => void
  reject: (error: Error) => void
  timer: ReturnType<typeof setTimeout>
}

function applyEvent(current: HomeAssistantState['entities'], { a = {}, c = {}, r = [] }: EntityEvent) {
  const entities: Record<string, Entity | undefined> = { ...current }
  for (const [id, { s, a: attributes }] of Object.entries(a)) entities[id] = { state: s, attributes }
  for (const [id, change] of Object.entries(c)) {
    const known = entities[id]
    if (!known) continue
    const attributes = { ...known.attributes, ...change['+']?.a }
    for (const name of change['-']?.a ?? []) delete attributes[name]
    entities[id] = { state: change['+']?.s ?? known.state, attributes }
  }
  for (const id of r) delete entities[id]
  return entities
}

/** One live connection, opened when something first subscribes and kept until the page closes. */
export function createHomeAssistant(
  baseUrl: string,
  entityIds: string[],
  auth: HomeAssistantAuth,
  createSocket: (url: string) => WebSocket = url => new WebSocket(url),
): HomeAssistant & { wake(): void; stop(): void } {
  let state: HomeAssistantState = { status: 'connecting', entities: {} }
  const listeners = new Set<() => void>()
  const waiting = new Map<number, Waiting>()
  let socket: WebSocket | null = null
  let started = false
  let attempt = 0 // a newer attempt replaces this one
  let nextId = 1
  let retryMs = 1000
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let pingTimer: ReturnType<typeof setInterval> | undefined

  function update(change: Partial<HomeAssistantState>) {
    state = { ...state, ...change }
    listeners.forEach(listener => listener())
  }

  function disconnect() {
    attempt++
    clearTimeout(retryTimer)
    clearInterval(pingTimer)
    const old = socket
    socket = null
    old?.close()
    for (const { reject, timer } of waiting.values()) {
      clearTimeout(timer)
      reject(new Error('The connection to Home Assistant closed'))
    }
    waiting.clear()
  }

  function retryLater() {
    disconnect()
    update({ status: 'unreachable' })
    retryTimer = setTimeout(connect, retryMs)
    retryMs = Math.min(retryMs * 2, MAX_RETRY_MS)
  }

  function endSession() {
    disconnect()
    update({ status: 'signed-out', entities: {} })
  }

  function request(message: Record<string, unknown>): Promise<void> {
    const open = socket
    if (!open) return Promise.reject(new Error('Not connected to Home Assistant'))
    const id = nextId++
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        waiting.delete(id)
        reject(new Error('Home Assistant did not answer'))
      }, REPLY_MS)
      waiting.set(id, { resolve, reject, timer })
      open.send(JSON.stringify({ id, ...message }))
    })
  }

  /** Phones can drop a connection without either side noticing. */
  function ping() {
    const current = attempt
    request({ type: 'ping' }).catch(() => {
      if (current === attempt) retryLater()
    })
  }

  function receive(message: Message, token: string) {
    if (message.type === 'auth_required') {
      socket?.send(JSON.stringify({ type: 'auth', access_token: token }))
    } else if (message.type === 'auth_invalid') {
      auth.forget()
      endSession()
    } else if (message.type === 'auth_ok') {
      pingTimer = setInterval(ping, PING_MS)
      const current = attempt
      request({ type: 'subscribe_entities', entity_ids: entityIds }).catch(() => {
        if (current === attempt) retryLater()
      })
    } else if (message.type === 'event' && message.event) {
      retryMs = 1000
      // The first event after connecting lists everything again.
      const known = state.status === 'connected' ? state.entities : {}
      update({ status: 'connected', entities: applyEvent(known, message.event) })
    } else if (message.id !== undefined) {
      const reply = waiting.get(message.id)
      if (!reply) return
      waiting.delete(message.id)
      clearTimeout(reply.timer)
      if (message.success === false) reply.reject(new Error(message.error?.message ?? 'Home Assistant refused'))
      else reply.resolve()
    }
  }

  async function connect() {
    const current = ++attempt
    let token: string
    try {
      token = await auth.getAccessToken()
    } catch (error) {
      if (current !== attempt) return
      if (error instanceof SignedOutError) endSession()
      else retryLater()
      return
    }
    if (current !== attempt) return
    const opened = createSocket(`${baseUrl.replace(/^http/, 'ws')}/api/websocket`)
    socket = opened
    // Covers a connection that never opens or never answers.
    retryTimer = setTimeout(() => {
      if (current === attempt && state.status !== 'connected') retryLater()
    }, REPLY_MS)
    opened.onmessage = event => {
      if (current === attempt) receive(JSON.parse(String(event.data)) as Message, token)
    }
    opened.onclose = () => {
      if (current === attempt) retryLater()
    }
  }

  async function start() {
    started = true
    try {
      await auth.finishSignIn()
    } catch {
      // Connecting reports that the user is still signed out.
    }
    await connect()
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      if (!started) start()
      return () => {
        listeners.delete(listener)
      }
    },
    callService: ({ domain, service, entityId, data = {} }: ServiceCall) =>
      request({ type: 'call_service', domain, service, service_data: data, target: { entity_id: entityId } }),
    signIn: auth.signIn,
    signOut() {
      endSession()
      return auth.signOut()
    },
    /** Checks the connection right away, for when a phone unlocks or finds signal again. */
    wake() {
      if (state.status === 'connected') ping()
      else if (state.status === 'unreachable') {
        disconnect()
        connect()
      }
    },
    stop: disconnect,
  }
}

function createForBrowser() {
  const auth = createHomeAssistantAuth(HOME_ASSISTANT_URL, {
    getStorage: () => window.localStorage,
    getSession: () => window.sessionStorage,
    getUrl: () => window.location.href,
    open: url => window.location.assign(url),
    replaceUrl: url => window.history.replaceState(null, '', url),
    fetch: (...request) => fetch(...request),
  })
  const service = createHomeAssistant(HOME_ASSISTANT_URL, [TEST_LIGHT_ID], auth)
  if (typeof window !== 'undefined') {
    window.addEventListener('online', service.wake)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') service.wake()
    })
  }
  return service
}

export const homeAssistant: HomeAssistant = createForBrowser()
