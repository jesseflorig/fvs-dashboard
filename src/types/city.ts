import type { Coordinates } from './map'

export interface CityBrief {
  title: string
  summary: string
  url: string
  imageUrl: string | null
  wikidataId: string | null
}

/** Each value is null when Wikidata does not have it. */
export interface CityDetails {
  county: string | null
  population: { count: number; year: number | null } | null
  areaSqMi: number | null
  elevationFeet: number | null
  foundedYear: number | null
  websiteUrl: string | null
  travelGuideUrl: string | null
  bannerUrl: string | null
}

export interface NearbyPlace extends Coordinates {
  title: string
  description: string
  url: string
}
