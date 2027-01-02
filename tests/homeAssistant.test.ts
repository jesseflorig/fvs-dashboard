import assert from 'node:assert/strict'
import { beforeEach, mock, test } from 'node:test'
import { createHomeAssistantAuth, SignedOutError } from '../src/services/homeAssistantAuth.ts'
import { createHomeAssistant } from '../src/services/homeAssistantService.ts'

const HASS = 'https://hass.example'
const LIGHT = 'light.test'

function fakeStorage(): Storage & { values: Map<string, string> } {
  const values = new Map<string, string>()
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  } as unknown as Storage & { values: Map<string, string> }
}

/** A browser on the dashboard, with a Home Assistant that gives out numbered tokens. */
function setUp(url = 'https://dash.example/#settings') {
  const world = {
    url,
    opened: '',
    status: 200,
    time: 0,
    storage: fakeStorage(),
    session: fakeStorage(),
    requests: [] as { path: string; body: Record<string, string> }[],
  }
  const fetch = async (input: unknown, init?: RequestInit) => {
    const body = Object.fromEntries(init?.body as URLSearchParams)
    world.requests.push({ path: new URL(String(input)).pathname, body })
    if (world.status === 0) throw new TypeError('offline')
    if (world.status !== 200) return new Response('{}', { status: world.status })
    return Response.json({
      access_token: `access-${world.requests.length}`,
      expires_in: 1800,
      ...(body.grant_type === 'authorization_code' && { refresh_token: 'refresh' }),
    })
  }
  const createAuth = () => createHomeAssistantAuth(HASS, {
    getStorage: () => world.storage,
    getSession: () => world.session,
    getUrl: () => world.url,
    open: next => { world.opened = next },
    replaceUrl: next => { world.url = new URL(next, world.url).href },
    fetch: fetch as typeof globalThis.fetch,
  }, () => world.time)
  return { world, createAuth }
}

async function signIn({ world, createAuth }: ReturnType<typeof setUp>) {
  createAuth().signIn()
  const query = new URL(world.opened).searchParams
  world.url = `${query.get('redirect_uri')}?code=one-time&state=${query.get('state')}`
  const auth = createAuth() // the page has loaded again
  await auth.finishSignIn()
  return auth
}

test('signs in on the Home Assistant page and keeps only the long-lived token', async () => {
  const setup = setUp()
  const auth = await signIn(setup)
  const { world } = setup
  const query = new URL(world.opened).searchParams
  assert.ok(world.opened.startsWith(`${HASS}/auth/authorize?`))
  assert.equal(query.get('client_id'), 'https://dash.example/')
  assert.equal(world.url, 'https://dash.example/')
  assert.deepEqual(world.requests, [{
    path: '/auth/token',
    body: { grant_type: 'authorization_code', code: 'one-time', client_id: 'https://dash.example/' },
  }])
  assert.equal(await auth.getAccessToken(), 'access-1')
  assert.deepEqual([...world.storage.values.values()], ['refresh'])
  assert.equal(world.session.values.size, 0)
})

test('ignores a sign-in this browser did not start', async () => {
  const { world, createAuth } = setUp('https://dash.example/?code=theirs&state=guess#van')
  const auth = createAuth()
  await auth.finishSignIn()
  assert.equal(world.requests.length, 0)
  assert.equal(world.url, 'https://dash.example/#van')
  await assert.rejects(auth.getAccessToken(), SignedOutError)
})

test('renews the short-lived token before it expires', async () => {
  const setup = setUp()
  const auth = await signIn(setup)
  setup.world.time = 28 * 60_000
  assert.equal(await auth.getAccessToken(), 'access-1')
  setup.world.time = 29 * 60_000
  assert.equal(await auth.getAccessToken(), 'access-2')
  assert.equal(setup.world.requests[1].body.grant_type, 'refresh_token')
})

test('an outage keeps the sign-in, but a refusal ends it', async () => {
  const setup = setUp()
  await signIn(setup)
  const auth = setup.createAuth()
  for (const status of [0, 502]) {
    setup.world.status = status
    await assert.rejects(auth.getAccessToken(), error => !(error instanceof SignedOutError))
    assert.equal(setup.world.storage.values.size, 1)
  }
  setup.world.status = 400
  await assert.rejects(auth.getAccessToken(), SignedOutError)
  assert.equal(setup.world.storage.values.size, 0)
})

test('signing out forgets the token even without a connection', async () => {
  const setup = setUp()
  const auth = await signIn(setup)
  setup.world.status = 0
  await assert.rejects(auth.signOut())
  assert.equal(setup.world.storage.values.size, 0)
  assert.deepEqual(setup.world.requests.at(-1), { path: '/auth/revoke', body: { token: 'refresh' } })
})

class FakeSocket {
  static opened: FakeSocket[] = []
  sent: Record<string, unknown>[] = []
  closed = false
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: (() => void) | null = null
  url: string
  constructor(url: string) {
    this.url = url
    FakeSocket.opened.push(this)
  }
  send(data: string) { this.sent.push(JSON.parse(data)) }
  close() { this.closed = true }
  receive(message: unknown) { this.onmessage?.({ data: JSON.stringify(message) }) }
}

const tick = async () => { for (let i = 0; i < 20; i++) await Promise.resolve() }
const latest = () => FakeSocket.opened.at(-1)!

beforeEach(() => {
  FakeSocket.opened = []
  mock.timers.reset()
})

async function connect() {
  const setup = setUp()
  await signIn(setup)
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const hass = createHomeAssistant(HASS, [LIGHT], setup.createAuth(), url => new FakeSocket(url) as unknown as WebSocket)
  hass.subscribe(() => {})
  await tick()
  welcome()
  return { hass, ...setup }
}

function welcome() {
  const socket = latest()
  socket.receive({ type: 'auth_required' })
  socket.receive({ type: 'auth_ok' })
  const { id } = socket.sent.at(-1)!
  socket.receive({ id, type: 'result', success: true })
  socket.receive({ id, type: 'event', event: { a: { [LIGHT]: { s: 'on', a: { brightness: 255, effect: 'x' } } } } })
}

test('connects, asks only for its own entities and follows their changes', async () => {
  const { hass } = await connect()
  const socket = latest()
  assert.equal(socket.url, 'wss://hass.example/api/websocket')
  assert.equal(socket.sent[0].type, 'auth')
  assert.deepEqual(socket.sent[1].entity_ids, [LIGHT])
  socket.receive({ id: 1, type: 'event', event: { c: { [LIGHT]: { '+': { a: { brightness: 9 } }, '-': { a: ['effect'] } } } } })
  assert.deepEqual(hass.getState(), {
    status: 'connected',
    entities: { [LIGHT]: { state: 'on', attributes: { brightness: 9 } } },
  })
  socket.receive({ id: 1, type: 'event', event: { r: [LIGHT] } })
  assert.equal(hass.getState().entities[LIGHT], undefined)
  hass.stop()
})

test('reports whether a command worked', async () => {
  const { hass } = await connect()
  const call = () => hass.callService({ domain: 'light', service: 'turn_on', entityId: LIGHT, data: { brightness_pct: 5 } })
  const worked = call()
  const { id, ...sent } = latest().sent.at(-1)!
  assert.deepEqual(sent, {
    type: 'call_service', domain: 'light', service: 'turn_on',
    service_data: { brightness_pct: 5 }, target: { entity_id: LIGHT },
  })
  latest().receive({ id, type: 'result', success: true })
  await worked
  const refused = call()
  latest().receive({ id: latest().sent.at(-1)!.id, type: 'result', success: false, error: { message: 'no' } })
  await assert.rejects(refused, /no/)
  const unanswered = call()
  mock.timers.tick(10_000)
  await assert.rejects(unanswered, /did not answer/)
  hass.stop()
})

test('reconnects after a drop, more slowly each time', async () => {
  const { hass } = await connect()
  latest().onclose?.()
  assert.equal(hass.getState().status, 'unreachable')
  mock.timers.tick(1000)
  await tick()
  assert.equal(FakeSocket.opened.length, 2)
  latest().onclose?.()
  mock.timers.tick(1999)
  await tick()
  assert.equal(FakeSocket.opened.length, 2)
  mock.timers.tick(1)
  await tick()
  welcome()
  assert.equal(hass.getState().status, 'connected')
  hass.stop()
})

test('notices a connection that went silent', async () => {
  const { hass } = await connect()
  mock.timers.tick(30_000)
  assert.equal(latest().sent.at(-1)!.type, 'ping')
  mock.timers.tick(10_000)
  await tick()
  assert.equal(hass.getState().status, 'unreachable')
  assert.ok(FakeSocket.opened[0].closed)
  hass.stop()
})

test('gives up on a connection that never opens, and tries again on waking', async () => {
  const { hass } = await connect()
  latest().onclose?.()
  mock.timers.tick(1000)
  await tick()
  mock.timers.tick(10_000)
  assert.equal(hass.getState().status, 'unreachable')
  hass.wake()
  await tick()
  welcome()
  assert.equal(hass.getState().status, 'connected')
  hass.stop()
})

test('a refused token signs out and stops trying', async () => {
  const { hass, world } = await connect()
  latest().receive({ type: 'auth_invalid' })
  assert.deepEqual(hass.getState(), { status: 'signed-out', entities: {} })
  assert.equal(world.storage.values.size, 0)
  mock.timers.tick(120_000)
  await tick()
  assert.equal(FakeSocket.opened.length, 1)
})
