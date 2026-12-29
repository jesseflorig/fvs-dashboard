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
  volumes: [sample({ state: 'healthy' }, '13'), sample({ state: 'unknown' }, '5')],
  targets: [sample({ state: 'up' }, '54')],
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

test('counts degraded and faulted volumes but not detached ones', () => {
  assert.equal(buildSnapshot(results(), 0).volumesUnhealthy, 0)
  const volumes = [sample({ state: 'degraded' }, '2'), sample({ state: 'faulted' }, '1')]
  assert.equal(buildSnapshot(results({ volumes }), 0).volumesUnhealthy, 3)
})

test('includes targets that are down in the total', () => {
  const targets = [sample({ state: 'up' }, '50'), sample({ state: 'down' }, '4')]
  const snapshot = buildSnapshot(results({ targets }), 0)
  assert.equal(snapshot.targetsUp, 50)
  assert.equal(snapshot.targetsTotal, 54)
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
