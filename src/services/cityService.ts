import type { CityBrief, CityFacts } from '../types/city'

const SUMMARY_URL = 'https://en.wikipedia.org/api/rest_v1/page/summary/'
const CLAIMS_URL = 'https://www.wikidata.org/w/api.php?action=wbgetclaims&format=json&origin=*'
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
  mainsnak: { datavalue?: { value: { amount: string; unit: string } } }
  qualifiers?: { P585?: { datavalue?: { value: { time: string } } }[] }
}

const POPULATION = 'P1082'
const ELEVATION = 'P2044'
const FEET_PER_UNIT: Record<string, number> = { Q11573: 3.28084, Q3710: 1 } // metres and feet

const cache = new Map<string, CityBrief | null>()
const factsCache = new Map<string, CityFacts>()

function claimYear(claim: Claim): number | null {
  const time = claim.qualifiers?.P585?.[0]?.datavalue?.value.time // like +2020-04-01T00:00:00Z
  return time ? Number.parseInt(time, 10) : null
}

/** The value Wikidata's editors prefer, or else the most recent one. */
async function getBestClaim(id: string, property: string) {
  const response = await fetch(`${CLAIMS_URL}&entity=${encodeURIComponent(id)}&property=${property}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`Wikidata returned HTTP ${response.status}`)
  const body = (await response.json()) as { claims?: Record<string, Claim[]>; error?: { code: string } }
  if (!body.claims) throw new Error(`Wikidata error: ${body.error?.code ?? 'no claims'}`)

  const usable = (body.claims[property] ?? []).filter(c => c.rank !== 'deprecated' && c.mainsnak.datavalue)
  const preferred = usable.filter(c => c.rank === 'preferred')
  const [best] = (preferred.length > 0 ? preferred : usable).sort(
    (a, b) => (claimYear(b) ?? -Infinity) - (claimYear(a) ?? -Infinity) || 0,
  )
  const value = best?.mainsnak.datavalue?.value
  return value ? { amount: Number(value.amount), unit: value.unit, year: claimYear(best) } : null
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

  /** Figures from the Wikidata entry that belongs to a city's Wikipedia article. */
  async getFacts(wikidataId: string): Promise<CityFacts> {
    const known = factsCache.get(wikidataId)
    if (known) return known

    const [population, elevation] = await Promise.all([
      getBestClaim(wikidataId, POPULATION),
      getBestClaim(wikidataId, ELEVATION),
    ])
    const feetPerUnit = elevation && FEET_PER_UNIT[elevation.unit.split('/').pop() ?? '']
    const facts: CityFacts = {
      population: population && { count: population.amount, year: population.year },
      elevationFeet: elevation && feetPerUnit ? Math.round(elevation.amount * feetPerUnit) : null,
    }
    factsCache.set(wikidataId, facts)
    return facts
  },
}
