import { useEffect, useState } from 'react'
import type { CityBrief, CityDetails, NearbyPlace } from '../../types/city'
import type { Coordinates } from '../../types/map'
import { cityService } from '../../services/cityService'
import { distanceMiles, formatDistance } from '../../services/placesService'
import { Card } from '../ui/Card'
import { Icon } from '../ui/Icon'

const RETRY_MS = 30_000

type Result<T> = { status: 'loading' | 'failed' } | { status: 'ready'; data: T }

/** Loads again whenever `key` changes, and keeps retrying while the van is out of signal. */
function useLookup<T>(key: string, lookup: (key: string) => Promise<T>): Result<T> {
  const [latest, setLatest] = useState<{ key: string; result: Result<T> }>()

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout>

    async function load() {
      try {
        const data = await lookup(key)
        if (active) setLatest({ key, result: { status: 'ready', data } })
      } catch {
        if (!active) return
        setLatest({ key, result: { status: 'failed' } })
        timer = setTimeout(load, RETRY_MS)
      }
    }

    load()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [key, lookup])

  // A result for another key is out of date, so this one is still loading.
  return latest?.key === key ? latest.result : { status: 'loading' }
}

function Facts({ details }: { details: CityDetails }) {
  const { county, population, areaSqMi, elevationFeet, foundedYear } = details
  const rows: [string, string][] = []
  if (county) rows.push(['County', county.replace(/ County$/, '')])
  if (population) {
    const year = population.year === null ? '' : ` (${population.year})`
    rows.push(['Population', population.count.toLocaleString() + year])
  }
  if (areaSqMi) {
    rows.push(['Area', `${areaSqMi.toLocaleString([], { maximumFractionDigits: areaSqMi < 10 ? 1 : 0 })} sq mi`])
    if (population) rows.push(['Density', `${Math.round(population.count / areaSqMi).toLocaleString()} / sq mi`])
  }
  if (elevationFeet !== null) rows.push(['Elevation', `${elevationFeet.toLocaleString()} ft`])
  if (foundedYear !== null) rows.push(['Founded', String(foundedYear)])
  if (rows.length === 0) return null

  return (
    <dl className="space-y-1 rounded-2xl glass-tile p-3">
      {rows.map(([label, value]) => (
        <div key={label} className="flex flex-wrap justify-between gap-x-3">
          <dt>{label}</dt>
          <dd className="font-medium text-white">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

interface NearbyControls {
  /** Distances are measured from here. */
  from: Coordinates
  shown: NearbyPlace | null
  onShow: (place: NearbyPlace) => void
}

function Nearby({ title, from, shown, onShow }: { title: string } & NearbyControls) {
  const result = useLookup(title, cityService.getNearby)
  if (result.status !== 'ready' || result.data.length === 0) return null

  return (
    <div>
      <h3 className="mb-1 font-semibold text-white">Nearby</h3>
      <ul className="space-y-1">
        {result.data.map(place => (
          <li key={place.url} className="flex items-center">
            <button
              type="button"
              aria-pressed={place.url === shown?.url}
              title="Show on the map"
              onClick={() => onShow(place)}
              className={`-ml-2 min-h-11 min-w-0 flex-1 cursor-pointer rounded-xl px-2 py-1 text-left hover:bg-white/15 ${
                place.url === shown?.url ? 'bg-white/10' : ''
              }`}
            >
              <span className="font-medium text-gray-200">{place.title}</span>
              <span className="block text-xs">
                {formatDistance(distanceMiles(from, place))} · {place.description}
              </span>
            </button>
            <a
              href={place.url}
              target="_blank"
              rel="noreferrer"
              aria-label={`${place.title} on Wikipedia (opens in a new tab)`}
              className="flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-white/15 hover:text-white"
            >
              <Icon name="external" className="size-4" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ExternalLink({ href, title, children }: { href: string; title?: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={title}
      className="inline-flex items-center gap-1 text-xs hover:text-white"
    >
      {children}
      <Icon name="external" className="size-3.5" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}

function Photo({ brief, bannerUrl }: { brief: CityBrief; bannerUrl: string | null }) {
  const url = bannerUrl ?? brief.imageUrl
  if (!url) return null
  return (
    <img
      src={url}
      alt=""
      className={`w-full rounded-2xl bg-gray-800 object-cover ${bannerUrl ? 'aspect-5/2' : 'aspect-video'}`}
    />
  )
}

/** Everything but the text is extra, so it stays hidden when it can't be loaded. */
function Brief({ brief, details, nearby }: { brief: CityBrief; details: CityDetails | null; nearby: NearbyControls }) {
  return (
    <>
      <Photo brief={brief} bannerUrl={details?.bannerUrl ?? null} />
      {details && <Facts details={details} />}
      <p className="leading-relaxed text-gray-200">{brief.summary}</p>
      <Nearby title={brief.title} {...nearby} />
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        <ExternalLink
          href={brief.url}
          title={`“${brief.title}” on Wikipedia. Text is licensed under CC BY-SA 4.0.`}
        >
          Wikipedia
        </ExternalLink>
        {details?.travelGuideUrl && <ExternalLink href={details.travelGuideUrl}>Wikivoyage</ExternalLink>}
        {details?.websiteUrl && <ExternalLink href={details.websiteUrl}>City website</ExternalLink>}
      </div>
    </>
  )
}

function DetailedBrief({ brief, wikidataId, nearby }: { brief: CityBrief; wikidataId: string; nearby: NearbyControls }) {
  const result = useLookup(wikidataId, cityService.getDetails)
  // Waiting avoids swapping one photo for another.
  if (result.status === 'loading') return <p className="px-1">Loading…</p>
  return <Brief brief={brief} details={result.status === 'ready' ? result.data : null} nearby={nearby} />
}

export function CityPanel({ city, ...nearby }: { city: string } & NearbyControls) {
  const result = useLookup(city, cityService.getBrief)

  return (
    <Card title={`About ${city}`} className="lg:col-span-2 lg:h-full">
      <div className="-mx-2 min-h-0 flex-1 space-y-3 overflow-y-auto px-2 text-sm text-gray-300">
        {result.status === 'loading' && <p className="px-1">Loading…</p>}
        {result.status === 'failed' && (
          <p role="alert" className="px-1">Can’t reach Wikipedia. Retrying every 30 seconds.</p>
        )}
        {result.status === 'ready' &&
          (result.data ? (result.data.wikidataId
            ? <DetailedBrief brief={result.data} wikidataId={result.data.wikidataId} nearby={nearby} />
            : <Brief brief={result.data} details={null} nearby={nearby} />) : <p className="px-1">No Wikipedia article found.</p>)}
      </div>
    </Card>
  )
}
