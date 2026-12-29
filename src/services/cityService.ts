import type { CityBrief, CityDetails, NearbyPlace } from '../types/city'

const SUMMARY_URL = 'https://en.wikipedia.org/api/rest_v1/page/summary/'
const WIKIDATA_URL = 'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*'
const SEARCH_URL = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*'
const BANNER_URL = 'https://commons.wikimedia.org/wiki/Special:FilePath/'
const TIMEOUT_MS = 8000

interface WikipediaSummary {
  type: string
  title: string
  extract: string
  content_urls: { desktop: { page: string } }
  thumbnail?: { source: string }
  wikibase_item?: string
}

interface Claim {
  rank: 'preferred' | 'normal' | 'deprecated'
  mainsnak: { datavalue?: { value: unknown } }
  qualifiers?: { P585?: { datavalue?: { value: { time: string } } }[] }
}

interface Entity {
  claims?: Record<string, Claim[]>
  sitelinks?: Record<string, { title: string }>
  labels?: { en?: { value: string } }
}

interface SearchPage {
  index: number
  title: string
  description?: string
  fullurl: string
  coordinates?: { lat: number; lon: number }[]
}

const PROPERTY = {
  county: 'P131',
  population: 'P1082',
  area: 'P2046',
  elevation: 'P2044',
  founded: 'P571',
  website: 'P856',
  banner: 'P948',
}
const FEET_PER_UNIT: Record<string, number> = { Q11573: 3.28084, Q3710: 1 } // metres and feet
const SQ_MI_PER_UNIT: Record<string, number> = { Q712226: 0.386102, Q232291: 1 } // square km and miles

const NEARBY_LIMIT = 5
const NEARBY_RADIUS = '15km'
// The search also finds agencies, schools and news events, so keep what sounds like a place to visit.
const WORTH_A_VISIT =
  /\b(museum|memorial|monument|park|trail|arch|canyon|rock formation|mountains?|summit|butte|dome|cave|lava tube|lake|reservoir|river|waterfall|beach|gardens?|zoo|aquarium|theat(er|re)|amphitheat(er|re)|cultural center|cemetery|lighthouse|ferris wheel|brewery|historic (site|district)|observatory|hot springs?|ghost town)\b/i
const NOT_A_VISIT =
  /\b(shooting|attack|killing|murder|assassination|crash|collision|disaster|proposed|construction|former|defunct|demolished|closed|school|college|company|agency)\b|\d{4}\s?[–-]\s?\d{4}/i

const cache = new Map<string, CityBrief | null>()
const detailsCache = new Map<string, CityDetails>()
const nearbyCache = new Map<string, NearbyPlace[]>()

async function getJson<T>(url: string, site: string): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`${site} returned HTTP ${response.status}`)
  const body = (await response.json()) as T & { error?: { code: string } }
  if (body.error) throw new Error(`${site} error: ${body.error.code}`)
  return body
}

async function getEntity(id: string, options: string): Promise<Entity> {
  const url = `${WIKIDATA_URL}&ids=${encodeURIComponent(id)}&${options}`
  const { entities } = await getJson<{ entities: Record<string, Entity> }>(url, 'Wikidata')
  return entities[id] ?? {}
}

const yearOf = (time: string) => Number.parseInt(time, 10) // from +2020-04-01T00:00:00Z

function claimYear(claim: Claim): number | null {
  const time = claim.qualifiers?.P585?.[0]?.datavalue?.value.time
  return time ? yearOf(time) : null
}

/** The value Wikidata's editors prefer, or else the most recent one. */
function bestClaim<T>(entity: Entity, property: string): { value: T; year: number | null } | null {
  const usable = (entity.claims?.[property] ?? []).filter(c => c.rank !== 'deprecated' && c.mainsnak.datavalue)
  const preferred = usable.filter(c => c.rank === 'preferred')
  const [best] = (preferred.length > 0 ? preferred : usable).sort(
    (a, b) => (claimYear(b) ?? -Infinity) - (claimYear(a) ?? -Infinity) || 0,
  )
  return best ? { value: best.mainsnak.datavalue!.value as T, year: claimYear(best) } : null
}

function convert(entity: Entity, property: string, perUnit: Record<string, number>): number | null {
  const quantity = bestClaim<{ amount: string; unit: string }>(entity, property)?.value
  const factor = quantity && perUnit[quantity.unit.split('/').pop() ?? '']
  return quantity && factor ? Number(quantity.amount) * factor : null
}

/** The county's name. Some cities sit in a state or a district instead, which is not worth showing. */
async function getCounty(entity: Entity): Promise<string | null> {
  const id = bestClaim<{ id: string }>(entity, PROPERTY.county)?.value.id
  if (!id) return null
  const name = (await getEntity(id, 'props=labels&languages=en')).labels?.en?.value ?? ''
  return /\b(County|Parish|Borough|Census Area)\b/.test(name) ? name : null
}

export const cityService = {
  /**
   * The start of the city's Wikipedia article, or null when there is no clear match. Only the
   * city name is sent, never coordinates. Answers are kept until the page reloads.
   */
  async getBrief(city: string): Promise<CityBrief | null> {
    const known = cache.get(city)
    if (known !== undefined) return known

    const response = await fetch(SUMMARY_URL + encodeURIComponent(city), {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok && response.status !== 404) {
      throw new Error(`Wikipedia returned HTTP ${response.status}`)
    }

    let brief: CityBrief | null = null
    if (response.ok) {
      const page = (await response.json()) as WikipediaSummary
      // Other types include lists of places that share a name.
      if (page.type === 'standard') {
        brief = {
          title: page.title,
          summary: page.extract,
          url: page.content_urls.desktop.page,
          imageUrl: page.thumbnail?.source ?? null,
          wikidataId: page.wikibase_item ?? null,
        }
      }
    }
    cache.set(city, brief)
    return brief
  },

  /** Details from the Wikidata entry that belongs to a city's Wikipedia article. */
  async getDetails(wikidataId: string): Promise<CityDetails> {
    const known = detailsCache.get(wikidataId)
    if (known) return known

    const entity = await getEntity(wikidataId, 'props=claims%7Csitelinks&sitefilter=enwikivoyage')
    const population = bestClaim<{ amount: string }>(entity, PROPERTY.population)
    const elevation = convert(entity, PROPERTY.elevation, FEET_PER_UNIT)
    const founded = bestClaim<{ time: string; precision: number }>(entity, PROPERTY.founded)?.value
    const website = bestClaim<string>(entity, PROPERTY.website)?.value
    const banner = bestClaim<string>(entity, PROPERTY.banner)?.value
    const guide = entity.sitelinks?.enwikivoyage?.title

    const details: CityDetails = {
      county: await getCounty(entity),
      population: population && { count: Number(population.value.amount), year: population.year },
      areaSqMi: convert(entity, PROPERTY.area, SQ_MI_PER_UNIT),
      elevationFeet: elevation === null ? null : Math.round(elevation),
      // Below 9, the date is only good to a decade or a century.
      foundedYear: founded && founded.precision >= 9 ? yearOf(founded.time) : null,
      websiteUrl: website && /^https?:\/\//.test(website) ? website : null,
      travelGuideUrl: guide
        ? `https://en.wikivoyage.org/wiki/${encodeURIComponent(guide.replace(/ /g, '_'))}`
        : null,
      bannerUrl: banner ? `${BANNER_URL}${encodeURIComponent(banner)}?width=1280` : null,
    }
    detailsCache.set(wikidataId, details)
    return details
  },

  /** Well-known places around a city, most popular first. Takes the city's article title. */
  async getNearby(title: string): Promise<NearbyPlace[]> {
    const known = nearbyCache.get(title)
    if (known) return known

    const search = new URLSearchParams({
      generator: 'search',
      gsrsearch: `neartitle:"${NEARBY_RADIUS},${title.replace(/"/g, '')}"`,
      gsrqiprofile: 'popular_inclinks_pv',
      gsrlimit: '50',
      prop: 'description|info|coordinates',
      inprop: 'url',
      colimit: 'max',
    })
    const body = await getJson<{ query?: { pages: SearchPage[] } }>(`${SEARCH_URL}&${search}`, 'Wikipedia')
    const places = (body.query?.pages ?? [])
      .sort((a, b) => a.index - b.index)
      .filter(({ title: name, description = '' }) =>
        WORTH_A_VISIT.test(description) && !NOT_A_VISIT.test(`${name} ${description}`))
      .flatMap(({ title: name, description = '', fullurl, coordinates }) => {
        const spot = coordinates?.[0]
        return spot
          ? [{ title: name, description, url: fullurl, latitude: spot.lat, longitude: spot.lon }]
          : []
      })
      .slice(0, NEARBY_LIMIT)
    nearbyCache.set(title, places)
    return places
  },
}
