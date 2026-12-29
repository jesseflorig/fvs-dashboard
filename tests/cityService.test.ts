import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { cityService } from '../src/services/cityService.ts'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

const page = (overrides = {}) => ({
  type: 'standard',
  title: 'Sample City',
  extract: 'A city.',
  content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Sample_City' } },
  ...overrides,
})

test('reads a summary once and then remembers it', async () => {
  const requests: string[] = []
  globalThis.fetch = async url => {
    requests.push(String(url))
    return Response.json(page())
  }
  const expected = {
    title: 'Sample City',
    summary: 'A city.',
    url: 'https://en.wikipedia.org/wiki/Sample_City',
    imageUrl: null,
  }
  assert.deepEqual(await cityService.getBrief('Sample City, ST'), expected)
  assert.deepEqual(await cityService.getBrief('Sample City, ST'), expected)
  assert.equal(requests.length, 1)
  assert.ok(requests[0].endsWith('/Sample%20City%2C%20ST'))
})

test('has no brief for missing or ambiguous names', async () => {
  globalThis.fetch = async () => new Response('{}', { status: 404 })
  assert.equal(await cityService.getBrief('Missing'), null)
  globalThis.fetch = async () => Response.json(page({ type: 'disambiguation' }))
  assert.equal(await cityService.getBrief('Ambiguous'), null)
})

test('reports a failure and can succeed on the next try', async () => {
  globalThis.fetch = async () => new Response('', { status: 503 })
  await assert.rejects(cityService.getBrief('Flaky'), /HTTP 503/)
  globalThis.fetch = async () => Response.json(page())
  assert.equal((await cityService.getBrief('Flaky'))?.title, 'Sample City')
})
