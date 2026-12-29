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
    wikidataId: null,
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

const claim = (amount: string, { rank = 'normal', unit = '1', time = '' } = {}) => ({
  rank,
  mainsnak: { datavalue: { value: { amount, unit } } },
  ...(time && { qualifiers: { P585: [{ datavalue: { value: { time } } }] } }),
})

function serveClaims(claims: Record<string, unknown[]>) {
  globalThis.fetch = async url => {
    const property = new URL(String(url)).searchParams.get('property')!
    return Response.json({ claims: claims[property] ? { [property]: claims[property] } : {} })
  }
}

test('uses the preferred population and converts metres to feet', async () => {
  serveClaims({
    P1082: [
      claim('+900', { time: '+2023-01-01T00:00:00Z' }),
      claim('+800', { rank: 'preferred', time: '+2020-04-01T00:00:00Z' }),
    ],
    P2044: [claim('+1609', { unit: 'http://www.wikidata.org/entity/Q11573' })],
  })
  assert.deepEqual(await cityService.getFacts('Q1'), {
    population: { count: 800, year: 2020 },
    elevationFeet: 5279,
  })
})

test('falls back to the latest population and skips unknown units', async () => {
  serveClaims({
    P1082: [
      claim('+500'),
      claim('+700', { time: '+2020-04-01T00:00:00Z' }),
      claim('+600', { time: '+2010-04-01T00:00:00Z' }),
      claim('+1', { rank: 'deprecated', time: '+2024-01-01T00:00:00Z' }),
    ],
    P2044: [claim('+5', { unit: 'http://www.wikidata.org/entity/Q999' })],
  })
  assert.deepEqual(await cityService.getFacts('Q2'), {
    population: { count: 700, year: 2020 },
    elevationFeet: null,
  })
})

test('does not remember missing figures after a refusal', async () => {
  globalThis.fetch = async () => new Response('', { status: 429 })
  await assert.rejects(cityService.getFacts('Q3'), /HTTP 429/)
  serveClaims({})
  assert.deepEqual(await cityService.getFacts('Q3'), { population: null, elevationFeet: null })
})
