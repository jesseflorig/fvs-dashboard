export interface CityBrief {
  title: string
  summary: string
  url: string
  imageUrl: string | null
  wikidataId: string | null
}

/** Each figure is null when Wikidata does not have it. */
export interface CityFacts {
  population: { count: number; year: number | null } | null
  elevationFeet: number | null
}
