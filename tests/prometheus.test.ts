import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildSnapshot, createPrometheus, type HomelabResults } from '../server/prometheus.ts'

const sample = (metric: Record<string, string>, value: string) => ({
  metric,
  value: [0, value] as [number, string],
})

const results = (overrides: Partial<HomelabResults> = {}): HomelabResults => ({
  ready: [sample({ node: 'node2' }, '0'), sample({ node: 'node1' }, '1')],
  cpu: [sample({ nodename: 'node1' }, '0.25')],
  memory: [sample({ nodename: 'node1' }, 'NaN')],
  disk: [],
  alerts: [sample({ alertname: 'Watchdog', severity: 'none' }, '1')],
  edge: [sample({ job: 'edge-node-exporter' }, '1')],
  frigate: [sample({ job: 'nvr-node-exporter' }, '1')],
  firewallExporter: [sample({ job: 'opnsense-exporter' }, '1')],
  firewallDevices: [sample({}, '25')],
  ...overrides,
})

test('sorts nodes and keeps missing readings as null', () => {
  const { nodes } = buildSnapshot(results(), 0)
  assert.deepEqual(nodes, [
    { name: 'node1', ready: true, cpu: 0.25, memory: null, disk: null },
    { name: 'node2', ready: false, cpu: null, memory: null, disk: null },
  ])
})

test('treats Watchdog as a health signal, not an alert', () => {
  const healthy = buildSnapshot(results(), 0)
  assert.equal(healthy.watchdogFiring, true)
  assert.deepEqual(healthy.alerts, [])

  const silent = buildSnapshot(results({ alerts: [] }), 0)
  assert.equal(silent.watchdogFiring, false)
})

test('reports what each alert is about and when it started', () => {
  const down = { alertname: 'EdgeServiceDown', severity: 'critical', instance: '10.1.10.10:9100' }
  const { alerts } = buildSnapshot(results({ alerts: [sample(down, '1798530198')] }), 0)
  assert.deepEqual(alerts, [
    { name: 'EdgeServiceDown', severity: 'critical', target: '10.1.10.10:9100', startedAt: 1798530198000 },
  ])
})

const online = (overrides: Partial<HomelabResults> = {}) =>
  Object.fromEntries(buildSnapshot(results(overrides), 0).computers.map(c => [c.name, c.online]))

test('reports edge, opnsense and nvr as online', () => {
  assert.deepEqual(online(), { edge: true, opnsense: true, nvr: true })
})

test('reports each computer as offline', () => {
  assert.equal(online({ frigate: [sample({}, '0')] }).nvr, false)
  assert.equal(online({ edge: [sample({}, '0')] }).edge, false)
  assert.equal(online({ firewallDevices: [] }).opnsense, false)
})

test('a firewall problem does not change the edge status', () => {
  assert.deepEqual(online({ firewallDevices: [] }), { edge: true, opnsense: false, nvr: true })
  assert.deepEqual(online({ firewallExporter: [], firewallDevices: [] }), { edge: true, opnsense: null, nvr: true })
})

test('reports usage for computers that have it and null for the rest', () => {
  const { computers } = buildSnapshot(
    results({
      cpu: [sample({ nodename: 'nvr' }, '0.12')],
      memory: [sample({ nodename: 'nvr' }, '0.08')],
      disk: [sample({ nodename: 'nvr' }, '0.13')],
    }),
    0,
  )
  const none = { cpu: null, memory: null, disk: null }
  assert.deepEqual(computers, [
    { name: 'opnsense', online: true, ...none },
    { name: 'edge', online: true, ...none },
    { name: 'nvr', online: true, cpu: 0.12, memory: 0.08, disk: 0.13 },
  ])
})

test('reports missing monitoring as unknown, not online or offline', () => {
  const unknown = { edge: null, opnsense: null, nvr: null }
  assert.deepEqual(online({ edge: [], frigate: [], firewallExporter: [], firewallDevices: [] }), unknown)
  assert.equal(online({ firewallExporter: [sample({}, '0')] }).opnsense, null)
})

test('rejects an empty node list instead of reporting health', () => {
  assert.throws(() => buildSnapshot(results({ ready: [] }), 0), /no node data/)
})

function setUp() {
  const world = {
    time: 1000,
    requests: [] as string[],
    answer: () => Response.json({ status: 'success', data: { resultType: 'vector', result: [sample({ node: 'node1' }, '1')] } }),
  }
  const prometheus = createPrometheus({
    url: 'http://prometheus.example',
    now: () => world.time,
    fetch: async request => {
      world.requests.push(String(request))
      return world.answer()
    },
  })
  return { world, prometheus }
}

test('rejects HTTP and query errors, and tries again next time', async () => {
  const { world, prometheus } = setUp()
  const works = world.answer
  world.answer = () => new Response('', { status: 503 })
  await assert.rejects(prometheus.getSnapshot(), /HTTP 503/)
  world.answer = () => Response.json({ status: 'error', error: 'bad query' })
  await assert.rejects(prometheus.getSnapshot(), /bad query/)
  world.answer = works
  assert.equal((await prometheus.getSnapshot()).nodes.length, 1)
})

test('viewers share one answer for 15 seconds', async () => {
  const { world, prometheus } = setUp()
  const [first, second] = await Promise.all([prometheus.getSnapshot(), prometheus.getSnapshot()])
  assert.equal(first, second)
  assert.equal(world.requests.length, 9)
  assert.ok(world.requests.every(url => url.startsWith('http://prometheus.example/api/v1/query?query=')))
  world.time += 14_999
  await prometheus.getSnapshot()
  assert.equal(world.requests.length, 9)
  world.time += 1
  assert.equal((await prometheus.getSnapshot()).fetchedAt, 16_000)
  assert.equal(world.requests.length, 18)
})

test('reports a failure instead of passing off an old answer as current', async () => {
  const { world, prometheus } = setUp()
  await prometheus.getSnapshot()
  world.time += 15_000
  world.answer = () => new Response('', { status: 503 })
  await assert.rejects(prometheus.getSnapshot(), /HTTP 503/)
})
