import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { buildSnapshot, homelabService, type HomelabResults } from '../src/services/homelabService.ts'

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

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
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

test('rejects HTTP and query errors', async () => {
  globalThis.fetch = async () => new Response('', { status: 503 })
  await assert.rejects(homelabService.getSnapshot(), /HTTP 503/)

  globalThis.fetch = async () => Response.json({ status: 'error', error: 'bad query' })
  await assert.rejects(homelabService.getSnapshot(), /bad query/)
})
