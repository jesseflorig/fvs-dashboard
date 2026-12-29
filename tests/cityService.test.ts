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

const claim = (value: unknown, { rank = 'normal', time = '' } = {}) => ({
  rank,
  mainsnak: { datavalue: { value } },
  ...(time && { qualifiers: { P585: [{ datavalue: { value: { time } } }] } }),
})
const amount = (value: string, unit = '1') => ({ amount: value, unit: `http://www.wikidata.org/entity/${unit}` })
const none = {
  county: null,
  population: null,
  areaSqMi: null,
  elevationFeet: null,
  foundedYear: null,
  websiteUrl: null,
  travelGuideUrl: null,
  bannerUrl: null,
}

function serveEntities(entities: Record<string, unknown>) {
  globalThis.fetch = async url => {
    const id = new URL(String(url)).searchParams.get('ids')!
    return Response.json({ entities: { [id]: entities[id] ?? {} } })
  }
}

test('reads every detail from Wikidata', async () => {
  serveEntities({
    Q1: {
      claims: {
        P131: [claim({ id: 'Q10' })],
        P1082: [
          claim(amount('+900'), { time: '+2023-01-01T00:00:00Z' }),
          claim(amount('+800'), { rank: 'preferred', time: '+2020-04-01T00:00:00Z' }),
        ],
        P2046: [claim(amount('+100', 'Q712226'))],
        P2044: [claim(amount('+1609', 'Q11573'))],
        P571: [claim({ time: '+1878-00-00T00:00:00Z', precision: 9 })],
        P856: [claim('http://old.example', { rank: 'deprecated' }), claim('https://city.example')],
        P948: [claim('City banner.jpg')],
      },
      sitelinks: { enwikivoyage: { title: 'Sample City' } },
    },
    Q10: { labels: { en: { value: 'Grand County' } } },
  })
  const { areaSqMi, ...rest } = await cityService.getDetails('Q1')
  assert.equal(areaSqMi?.toFixed(1), '38.6')
  assert.deepEqual(rest, {
    county: 'Grand County',
    population: { count: 800, year: 2020 },
    elevationFeet: 5279,
    foundedYear: 1878,
    websiteUrl: 'https://city.example',
    travelGuideUrl: 'https://en.wikivoyage.org/wiki/Sample_City',
    bannerUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/City%20banner.jpg?width=1280',
  })
})

test('uses the latest population and leaves out details it cannot trust', async () => {
  serveEntities({
    Q2: {
      claims: {
        P131: [claim({ id: 'Q20' })],
        P1082: [
          claim(amount('+500')),
          claim(amount('+700'), { time: '+2020-04-01T00:00:00Z' }),
          claim(amount('+600'), { time: '+2010-04-01T00:00:00Z' }),
          claim(amount('+1'), { rank: 'deprecated', time: '+2024-01-01T00:00:00Z' }),
        ],
        P2044: [claim(amount('+5', 'Q999'))],
        P571: [claim({ time: '+1800-00-00T00:00:00Z', precision: 7 })],
        P856: [claim('javascript:alert(1)')],
      },
    },
    Q20: { labels: { en: { value: 'Utah' } } },
  })
  assert.deepEqual(await cityService.getDetails('Q2'), { ...none, population: { count: 700, year: 2020 } })
})

test('does not remember missing details after a refusal', async () => {
  globalThis.fetch = async () => new Response('', { status: 429 })
  await assert.rejects(cityService.getDetails('Q3'), /HTTP 429/)
  globalThis.fetch = async () => Response.json({ error: { code: 'maxlag' } })
  await assert.rejects(cityService.getDetails('Q3'), /maxlag/)
  serveEntities({})
  assert.deepEqual(await cityService.getDetails('Q3'), none)
})

test('lists places to visit by popularity and drops the rest', async () => {
  const found = [
    ['Second Arch', 'Natural arch in Utah'],
    ['First Museum', 'Regional museum'],
    ['City Park shooting', 'Mass shooting in a park'],
    ['Old Park', 'Trolley park (1906–1915)'],
    ['Park High School', 'School near a park'],
    ['KXYZ', 'Radio station'],
    ['No description', undefined],
    ['Unplaced Museum', 'Museum'],
  ]
  const order = [2, 1, 3, 4, 5, 6, 7, 8]
  let requested = ''
  globalThis.fetch = async url => {
    requested = new URL(String(url)).searchParams.get('gsrsearch')!
    const pages = found.map(([title, description], i) => ({
      index: order[i],
      title,
      description,
      fullurl: `https://w/${i}`,
      ...(title !== 'Unplaced Museum' && { coordinates: [{ lat: 38 + i, lon: -109 }] }),
    }))
    return Response.json({ query: { pages } })
  }
  const places = await cityService.getNearby('Moab, Utah')
  assert.deepEqual(places.map(place => [place.title, place.latitude, place.longitude]), [
    ['First Museum', 39, -109],
    ['Second Arch', 38, -109],
  ])
  assert.equal(requested, 'neartitle:"15km,Moab, Utah"')
  globalThis.fetch = async () => Response.json({ batchcomplete: true })
  assert.deepEqual(await cityService.getNearby('Empty'), [])
})
