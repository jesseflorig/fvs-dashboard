import assert from 'node:assert/strict'
import { beforeEach, mock, test } from 'node:test'
import { createGatewayService } from '../src/services/gatewayService.ts'

class FakeEvents {
  static opened: FakeEvents[] = []
  closed = false
  onmessage: ((event: { data: string }) => void) | null = null
  onerror: (() => void) | null = null
  constructor() { FakeEvents.opened.push(this) }
  close() { this.closed = true }
  receive(on: boolean) {
    this.onmessage?.({ data: JSON.stringify({ lights: { test: { status: 'ready', on, brightness: null, color: null } } }) })
  }
}
const latest = () => FakeEvents.opened.at(-1)!

beforeEach(() => {
  FakeEvents.opened = []
  mock.timers.reset()
  mock.timers.enable({ apis: ['setTimeout'] })
})

function setUp(status = 204) {
  const requests: { url: string; init?: RequestInit }[] = []
  const service = createGatewayService({
    openEvents: () => new FakeEvents() as unknown as EventSource,
    fetch: (async (url, init) => {
      requests.push({ url: String(url), init })
      return new Response(null, { status })
    }) as typeof fetch,
  })
  return { service, requests, statusOf: (name = 'test') => service.getLight(name).status }
}

test('follows the gateway only while something listens', () => {
  const { service, statusOf } = setUp()
  assert.equal(FakeEvents.opened.length, 0)
  const leave = service.subscribe(() => {})
  service.subscribe(() => {})()
  assert.equal(statusOf(), 'connecting')
  latest().receive(true)
  assert.deepEqual(service.getLight('test'), { status: 'ready', on: true, brightness: null, color: null })
  assert.equal(statusOf('unknown'), 'offline')
  leave()
  assert.ok(latest().closed)
  service.subscribe(() => {})
  assert.equal(statusOf(), 'connecting')
  assert.equal(FakeEvents.opened.length, 2)
})

test('reconnects after an error or a long silence', () => {
  const { service, statusOf } = setUp()
  service.subscribe(() => {})
  latest().onerror?.()
  assert.equal(statusOf(), 'unreachable')
  mock.timers.tick(1000)
  latest().receive(true)
  mock.timers.tick(39_999)
  assert.equal(statusOf(), 'ready')
  mock.timers.tick(1)
  assert.equal(statusOf(), 'unreachable')
  service.wake()
  latest().receive(true)
  assert.equal(statusOf(), 'ready')
  assert.equal(FakeEvents.opened.length, 3)
})

test('sends a change and reports a refusal', async () => {
  const { service, requests } = setUp()
  await service.changeLight('test', { brightness: 20 })
  assert.equal(requests[0].url, '/api/lights/test')
  assert.equal(requests[0].init?.body, '{"brightness":20}')
  await assert.rejects(setUp(502).service.changeLight('test', { on: true }), /HTTP 502/)
})
