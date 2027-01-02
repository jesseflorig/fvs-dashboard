import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { homelabService } from '../src/services/homelabService.ts'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

test('asks only the gateway', async () => {
  const snapshot = { computers: [], nodes: [], alerts: [], watchdogFiring: true, fetchedAt: 5 }
  const requests: unknown[] = []
  globalThis.fetch = async request => {
    requests.push(request)
    return Response.json(snapshot)
  }
  assert.deepEqual(await homelabService.getSnapshot(), snapshot)
  assert.deepEqual(requests, ['/api/homelab'])
})

test('says whether the gateway or Prometheus failed', async () => {
  globalThis.fetch = async () => new Response('', { status: 502 })
  await assert.rejects(homelabService.getSnapshot(), /Prometheus/)
  globalThis.fetch = async () => new Response('', { status: 404 })
  await assert.rejects(homelabService.getSnapshot(), /gateway returned HTTP 404/)
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch') }
  await assert.rejects(homelabService.getSnapshot(), /gateway did not answer/)
})
