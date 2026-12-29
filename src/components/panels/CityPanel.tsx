import { useEffect, useState } from 'react'
import type { CityBrief } from '../../types/city'
import { cityService } from '../../services/cityService'
import { Card } from '../ui/Card'

const RETRY_MS = 30_000

type Result = { status: 'loading' | 'failed' } | { status: 'ready'; brief: CityBrief | null }

function useCityBrief(city: string): Result {
  const [result, setResult] = useState<Result>({ status: 'loading' })

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout>

    async function load() {
      try {
        const brief = await cityService.getBrief(city)
        if (active) setResult({ status: 'ready', brief })
      } catch {
        if (!active) return
        setResult({ status: 'failed' })
        timer = setTimeout(load, RETRY_MS) // the van is often out of signal
      }
    }

    setResult({ status: 'loading' })
    load()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [city])

  return result
}

function Brief({ brief }: { brief: CityBrief }) {
  return (
    <>
      {brief.imageUrl && (
        <img src={brief.imageUrl} alt="" className="aspect-video w-full rounded-2xl bg-gray-800 object-cover" />
      )}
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
  const result = useCityBrief(city)

  return (
    <Card title={`About ${city}`} className="lg:h-full">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto text-sm text-gray-300">
        {result.status === 'loading' && <p className="px-1">Loading…</p>}
        {result.status === 'failed' && (
          <p role="alert" className="px-1">Can’t reach Wikipedia. Retrying every 30 seconds.</p>
        )}
        {result.status === 'ready' &&
          (result.brief ? <Brief brief={result.brief} /> : <p className="px-1">No Wikipedia article found.</p>)}
      </div>
    </Card>
  )
}
