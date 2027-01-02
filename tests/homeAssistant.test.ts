import assert from 'node:assert/strict'
import { beforeEach, mock, test } from 'node:test'
import { createHomeAssistant } from '../server/homeAssistant.ts'

const LIGHT = 'light.test'

class FakeSocket {
  static opened: FakeSocket[] = []
  readyState = 1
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
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
})

const create = (token = 'secret') => createHomeAssistant({
  url: 'https://hass.example',
  token,
  entityIds: [LIGHT],
  createSocket: url => new FakeSocket(url) as unknown as WebSocket,
})

function welcome() {
  const socket = latest()
  socket.receive({ type: 'auth_required' })
  socket.receive({ type: 'auth_ok' })
  const { id } = socket.sent.at(-1)!
  socket.receive({ id, type: 'result', success: true })
  socket.receive({ id, type: 'event', event: { a: { [LIGHT]: { s: 'on', a: { brightness: 255, effect: 'x' } } } } })
}

function connect() {
  const hass = create()
  welcome()
  return hass
}

test('signs in, asks only for its own entities and follows their changes', () => {
  const hass = connect()
  const socket = latest()
  assert.equal(socket.url, 'wss://hass.example/api/websocket')
  assert.deepEqual(socket.sent[0], { type: 'auth', access_token: 'secret' })
  assert.deepEqual(socket.sent[1].entity_ids, [LIGHT])
  socket.receive({ id: 1, type: 'event', event: { c: { [LIGHT]: { '+': { a: { brightness: 9 } }, '-': { a: ['effect'] } } } } })
  assert.deepEqual(hass.getState(), {
    status: 'connected',
    entities: { [LIGHT]: { state: 'on', attributes: { brightness: 9 } } },
  })
  socket.receive({ id: 1, type: 'event', event: { r: [LIGHT] } })
  assert.equal(hass.getState().entities[LIGHT], undefined)
})

test('reports whether a command worked', async () => {
  const hass = connect()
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
  latest().readyState = 0
  await assert.rejects(call(), /Not connected/)
})

test('reconnects after a drop, more slowly each time', () => {
  const hass = connect()
  latest().onclose?.()
  assert.equal(hass.getState().status, 'unreachable')
  mock.timers.tick(1000)
  assert.equal(FakeSocket.opened.length, 2)
  latest().onclose?.()
  mock.timers.tick(1999)
  assert.equal(FakeSocket.opened.length, 2)
  mock.timers.tick(1)
  welcome()
  assert.equal(hass.getState().status, 'connected')
})

test('notices a connection that went silent or never opened', async () => {
  const hass = connect()
  mock.timers.tick(30_000)
  assert.equal(latest().sent.at(-1)!.type, 'ping')
  mock.timers.tick(10_000)
  await tick()
  assert.equal(hass.getState().status, 'unreachable')
  assert.ok(FakeSocket.opened[0].closed)
  mock.timers.tick(1000)
  assert.equal(FakeSocket.opened.length, 2)
  mock.timers.tick(10_000)
  mock.timers.tick(2000)
  assert.equal(FakeSocket.opened.length, 3)
})

test('does not keep trying a token that is missing or refused', () => {
  assert.equal(create('').getState().status, 'refused')
  assert.equal(FakeSocket.opened.length, 0)
  const hass = connect()
  latest().receive({ type: 'auth_invalid' })
  assert.deepEqual(hass.getState(), { status: 'refused', entities: {} })
  mock.timers.tick(120_000)
  assert.equal(FakeSocket.opened.length, 1)
})
