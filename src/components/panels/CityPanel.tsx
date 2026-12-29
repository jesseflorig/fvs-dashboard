import { useEffect, useState } from 'react'
import type { CityBrief } from '../../types/city'
import { cityService } from '../../services/cityService'
import { Card } from '../ui/Card'

const RETRY_MS = 30_000

type Result<T> = { status: 'loading' | 'failed' } | { status: 'ready'; data: T }

/** Loads again whenever `key` changes, and keeps retrying while the van is out of signal. */
function useLookup<T>(key: string, lookup: (key: string) => Promise<T>): Result<T> {
  const [result, setResult] = useState<Result<T>>({ status: 'loading' })

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout>

    async function load() {
      try {
        const data = await lookup(key)
        if (active) setResult({ status: 'ready', data })
      } catch {
        if (!active) return
        setResult({ status: 'failed' })
        timer = setTimeout(load, RETRY_MS)
      }
    }

    setResult({ status: 'loading' })
    load()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [key, lookup])

  return result
}

/** Extra to the brief, so it stays hidden while loading or when Wikidata can't be reached. */
function Facts({ wikidataId }: { wikidataId: string }) {
  const result = useLookup(wikidataId, cityService.getFacts)
  if (result.status !== 'ready') return null

  const { population, elevationFeet } = result.data
  const rows: [string, string][] = []
  if (population) {
    const year = population.year === null ? '' : ` (${population.year})`
    rows.push(['Population', population.count.toLocaleString() + year])
  }
  if (elevationFeet !== null) rows.push(['Elevation', `${elevationFeet.toLocaleString()} ft`])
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

function Brief({ brief }: { brief: CityBrief }) {
  return (
    <>
      {brief.imageUrl && (
        <img src={brief.imageUrl} alt="" className="aspect-video w-full rounded-2xl bg-gray-800 object-cover" />
      )}
      {brief.wikidataId && <Facts wikidataId={brief.wikidataId} />}
      <p className="leading-relaxed text-gray-200">{brief.summary}</p>
      <p className="text-xs text-gray-300">
        From{' '}
        <a href={brief.url} target="_blank" rel="noreferrer" className="underline hover:text-white">
          “{brief.title}” on Wikipedia
        </a>
        ,{' '}
        <a
          href="https://creativecommons.org/licenses/by-sa/4.0/"
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-white"
        >
          CC BY-SA 4.0
        </a>
      </p>
    </>
  )
}

export function CityPanel({ city }: { city: string }) {
  const result = useLookup(city, cityService.getBrief)

  return (
    <Card title={`About ${city}`} className="lg:h-full">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto text-sm text-gray-300">
        {result.status === 'loading' && <p className="px-1">Loading…</p>}
        {result.status === 'failed' && (
          <p role="alert" className="px-1">Can’t reach Wikipedia. Retrying every 30 seconds.</p>
        )}
        {result.status === 'ready' &&
          (result.data ? <Brief brief={result.data} /> : <p className="px-1">No Wikipedia article found.</p>)}
      </div>
    </Card>
  )
}
