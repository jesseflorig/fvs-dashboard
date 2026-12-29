import type { CityBrief } from '../types/city'

const SUMMARY_URL = 'https://en.wikipedia.org/api/rest_v1/page/summary/'
const TIMEOUT_MS = 8000

interface WikipediaSummary {
  type: string
  title: string
  extract: string
  content_urls: { desktop: { page: string } }
  thumbnail?: { source: string }
}

const cache = new Map<string, CityBrief | null>()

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
        }
      }
    }
    cache.set(city, brief)
    return brief
  },
}
