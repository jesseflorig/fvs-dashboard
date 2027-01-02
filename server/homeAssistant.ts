const PING_MS = 30_000
const REPLY_MS = 10_000
const MAX_RETRY_MS = 30_000

export interface Entity {
  state: string
  attributes: Record<string, unknown>
}

export interface HomeAssistantState {
  /** Refused means the token is missing or wrong, so only a restart with another one helps. */
  status: 'connecting' | 'connected' | 'unreachable' | 'refused'
  /** Only the entities asked for. Out of date unless the status is connected. */
  entities: Readonly<Record<string, Entity | undefined>>
}

export interface ServiceCall {
  domain: string
  service: string
  entityId: string
  data?: Record<string, unknown>
}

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

interface Options {
  url: string
  token: string
  entityIds: string[]
  createSocket?: (url: string) => WebSocket
}

/** One live connection that reconnects until it is stopped. */
export function createHomeAssistant({ url, token, entityIds, createSocket = address => new WebSocket(address) }: Options) {
  let state: HomeAssistantState = { status: 'connecting', entities: {} }
  const listeners = new Set<() => void>()
  const waiting = new Map<number, Waiting>()
  let socket: WebSocket | null = null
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

  function refuse() {
    disconnect()
    update({ status: 'refused', entities: {} })
  }

  function request(message: Record<string, unknown>): Promise<void> {
    const open = socket
    if (!open || open.readyState !== 1) return Promise.reject(new Error('Not connected to Home Assistant'))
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

  /** Reconnects if this fails, because a connection can go silent without closing. */
  function requestOrReconnect(message: Record<string, unknown>) {
    const current = attempt
    request(message).catch(() => {
      if (current === attempt) retryLater()
    })
  }

  function receive(message: Message) {
    if (message.type === 'auth_required') {
      socket?.send(JSON.stringify({ type: 'auth', access_token: token }))
    } else if (message.type === 'auth_invalid') {
      refuse() // trying again would only add failed sign-ins to Home Assistant
    } else if (message.type === 'auth_ok') {
      pingTimer = setInterval(() => requestOrReconnect({ type: 'ping' }), PING_MS)
      requestOrReconnect({ type: 'subscribe_entities', entity_ids: entityIds })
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

  function connect() {
    const current = ++attempt
    const opened = createSocket(`${url.replace(/^http/, 'ws')}/api/websocket`)
    socket = opened
    // Covers a connection that never opens or never answers.
    retryTimer = setTimeout(() => {
      if (current === attempt && state.status !== 'connected') retryLater()
    }, REPLY_MS)
    opened.onmessage = event => {
      if (current === attempt) receive(JSON.parse(String(event.data)) as Message)
    }
    opened.onclose = () => {
      if (current === attempt) retryLater()
    }
    opened.onerror = () => {} // a close always follows
  }

  if (token) connect()
  else state = { status: 'refused', entities: {} }

  return {
    getState: () => state,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    callService: ({ domain, service, entityId, data = {} }: ServiceCall) =>
      request({ type: 'call_service', domain, service, service_data: data, target: { entity_id: entityId } }),
    stop: disconnect,
  }
}

export type HomeAssistant = Pick<ReturnType<typeof createHomeAssistant>, 'getState' | 'subscribe' | 'callService'>
