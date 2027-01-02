import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { mock, test } from 'node:test'
import { createGateway } from '../server/gateway.ts'
import type { HomeAssistantState, ServiceCall } from '../server/homeAssistant.ts'
import { LIGHTS, readLight } from '../server/lights.ts'
import { toNodeHandler } from '../server/node.js'
import type { HomelabSnapshot } from '../src/types/homelab.ts'

const ORIGIN = 'https://dash.example'
const SNAPSHOT: HomelabSnapshot = { computers: [], nodes: [], alerts: [], watchdogFiring: true, fetchedAt: 1 }

function setUp() {
  const calls: ServiceCall[] = []
  const listeners = new Set<() => void>()
  const world = {
    calls,
    listeners,
    fails: false,
    state: {
      status: 'connected',
      entities: { [LIGHTS.test]: { state: 'on', attributes: { brightness: 128, rgb_color: [0, 0, 255], secret: 'x' } } },
    } as HomeAssistantState,
    readHomelab: async () => SNAPSHOT,
  }
  const handle = createGateway({
    isAllowedOrigin: origin => origin === ORIGIN,
    prometheus: { getSnapshot: () => world.readHomelab() },
    hass: {
      getState: () => world.state,
      subscribe: listener => {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
      callService: async call => {
        calls.push(call)
        if (world.fails) throw new Error('offline')
      },
    },
  })
  const post = (path: string, body: unknown, origin: string | null = ORIGIN) =>
    handle(new Request(`http://gateway${path}`, {
      method: 'POST',
      headers: origin ? { Origin: origin } : {},
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }))
  return { world, handle, post }
}

test('turns allowed changes into commands for that light only', async () => {
  const { world, post } = setUp()
  for (const body of [{ on: false }, { on: true }, { brightness: 50, color: [1, 2, 3] }]) {
    assert.equal((await post('/api/lights/test', body)).status, 204)
  }
  const light = { domain: 'light', entityId: LIGHTS.test }
  assert.deepEqual(world.calls, [
    { ...light, service: 'turn_off' },
    { ...light, service: 'turn_on', data: {} },
    { ...light, service: 'turn_on', data: { brightness_pct: 50, rgb_color: [1, 2, 3] } },
  ])
})

test('refuses unexpected values', async () => {
  const { world, post } = setUp()
  const bodies = [
    '', 'not json', 'null', '[]', '{}', '"on"', { on: 'yes' }, { brightness: 0 }, { brightness: 101 }, { brightness: 5.5 },
    { color: [0, 0] }, { color: [0, 0, 256] }, { color: '#fff' }, { on: true, entity_id: 'lock.door' },
    { on: true, color: null }, JSON.stringify({ on: true }).padEnd(2000),
  ]
  for (const body of bodies) assert.equal((await post('/api/lights/test', body)).status, 400, JSON.stringify(body))
  assert.equal(world.calls.length, 0)
})

test('refuses other websites, other devices and other requests', async () => {
  const { world, handle, post } = setUp()
  for (const origin of [null, 'null', 'https://evil.example', `${ORIGIN}.evil.example`]) {
    assert.equal((await post('/api/lights/test', { on: true }, origin)).status, 403)
  }
  for (const path of ['/api/lights/door', '/api/lights/toString', `/api/lights/${LIGHTS.test}`, '/api/lights/test/x', '/api/states', '/']) {
    assert.equal((await post(path, { on: true })).status, 404, path)
  }
  assert.equal((await handle(new Request('http://gateway/api/lights/test'))).status, 404)
  assert.equal(world.calls.length, 0)
})

test('says when a command did not work, without the details', async () => {
  mock.method(console, 'warn', () => {})
  const { world, post } = setUp()
  world.fails = true
  const response = await post('/api/lights/test', { on: true })
  assert.equal(response.status, 502)
  assert.deepEqual(await response.json(), { message: 'The light did not change' })
})

test('reports a light only when it can be controlled', () => {
  const at = (state: string, attributes = {}) => readLight({ status: 'connected', entities: { a: { state, attributes } } }, 'a')
  assert.deepEqual(at('on', { brightness: 1, rgb_color: [1, 2, 3] }), { status: 'ready', on: true, brightness: 1, color: [1, 2, 3] })
  assert.deepEqual(at('off', { brightness: null, rgb_color: null }), { status: 'ready', on: false, brightness: null, color: null })
  assert.deepEqual(at('unavailable'), { status: 'offline' })
  assert.deepEqual(readLight({ status: 'connected', entities: {} }, 'a'), { status: 'offline' })
  for (const status of ['connecting', 'unreachable', 'refused'] as const) {
    assert.deepEqual(readLight({ status, entities: {} }, 'a'), { status })
  }
})

test('reports cluster status, and no internal details when that fails', async () => {
  const { world, handle } = setUp()
  const warn = mock.method(console, 'warn', () => {})
  const get = (path: string, method = 'GET') => handle(new Request(`http://gateway${path}`, { method }))
  const response = await get('/api/homelab')
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), SNAPSHOT)
  assert.equal((await get('/api/homelab', 'POST')).status, 404)
  assert.equal((await get('/api/homelab/query')).status, 404)

  world.readHomelab = async () => { throw new Error('http://internal.example refused') }
  const failure = await get('/api/homelab')
  assert.equal(failure.status, 502)
  assert.doesNotMatch(await failure.text(), /internal/)
  warn.mock.restore()
})

test('works over HTTP: live updates, commands and cleaning up after a viewer leaves', async () => {
  const { world, handle } = setUp()
  const server = createServer(toNodeHandler(handle))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const leave = new AbortController()
  try {
    const stream = await fetch(`${url}/api/events`, { signal: leave.signal })
    assert.equal(stream.headers.get('content-type'), 'text/event-stream')
    const reader = stream.body!.pipeThrough(new TextDecoderStream()).getReader()
    const next = async () => JSON.parse((await reader.read()).value!.replace('data: ', ''))
    assert.deepEqual(await next(), { lights: { test: { status: 'ready', on: true, brightness: 50, color: [0, 0, 255] } } })
    world.state = { status: 'unreachable', entities: {} }
    world.listeners.forEach(listener => listener())
    assert.deepEqual(await next(), { lights: { test: { status: 'unreachable' } } })

    const command = (body: string, Origin = ORIGIN) =>
      fetch(`${url}/api/lights/test`, { method: 'POST', headers: { Origin }, body }).then(response => response.status)
    assert.equal(await command('{"on":false}'), 204)
    assert.equal(await command('{"on":false}', 'https://evil.example'), 403)
    assert.equal(await command('x'.repeat(20_000)), 413)
    assert.equal(world.calls.length, 1)

    leave.abort()
    for (let i = 0; i < 100 && world.listeners.size > 0; i++) await new Promise(resolve => setTimeout(resolve, 10))
    assert.equal(world.listeners.size, 0)
  } finally {
    server.close()
    server.closeAllConnections()
  }
})

test('the example settings file holds no values', () => {
  const settings = readFileSync(new URL('../.env.example', import.meta.url), 'utf8').split('\n').filter(line => /^[^#]/.test(line))
  assert.deepEqual(settings, ['HASS_TOKEN='])
})
