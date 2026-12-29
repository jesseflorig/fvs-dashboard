import { useState, type FormEvent } from 'react'
import type { Coordinates, SavedPlace } from '../../types/map'
import { distanceMiles, formatDistance } from '../../services/placesService'
import { Icon } from '../ui/Icon'

const BUTTON = 'min-h-11 cursor-pointer rounded-full glass-tile px-4 font-medium hover:bg-white/15 disabled:opacity-30'

interface PlacesPanelProps {
  places: SavedPlace[]
  from: Coordinates
  /** The spot picked on the map for a new place. */
  draft: Coordinates | null
  adding: boolean
  onStartAdding: () => void
  onCancelAdding: () => void
  onSave: (name: string) => void
  onShow: (place: SavedPlace) => void
  onRemove: (id: string) => void
}

function NameForm({ onSave, onCancel }: { onSave: (name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (name.trim()) onSave(name.trim())
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <input
        autoFocus
        value={name}
        maxLength={40}
        aria-label="Place name"
        placeholder="Name this place"
        onChange={event => setName(event.target.value)}
        className="min-h-11 w-full rounded-xl bg-gray-950/60 px-3 text-white placeholder:text-gray-400"
      />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!name.trim()} className={BUTTON}>Save</button>
        <button type="button" onClick={onCancel} className={BUTTON}>Cancel</button>
      </div>
    </form>
  )
}

export function PlacesPanel({
  places, from, draft, adding, onStartAdding, onCancelAdding, onSave, onShow, onRemove,
}: PlacesPanelProps) {
  return (
    <section aria-label="Saved places" className="flex max-h-full min-h-0 flex-col sm:w-64 gap-2 rounded-2xl glass p-3 text-sm text-white">
      {places.length > 0 && (
        <ul className="min-h-0 space-y-1 overflow-y-auto">
          {places.map(place => (
            <li key={place.id} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onShow(place)}
                className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-xl px-2 text-left hover:bg-white/15"
              >
                <span className="truncate font-medium">{place.name}</span>
                <span className="shrink-0 text-gray-300">{formatDistance(distanceMiles(from, place))}</span>
              </button>
              <button
                type="button"
                aria-label={`Remove ${place.name}`}
                onClick={() => onRemove(place.id)}
                className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-gray-300 hover:bg-white/15 hover:text-white"
              >
                <Icon name="close" className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {draft ? (
        <NameForm onSave={onSave} onCancel={onCancelAdding} />
      ) : adding ? (
        <div className="space-y-2">
          <p role="status">Tap the map where the place is.</p>
          <button type="button" onClick={onCancelAdding} className={BUTTON}>Cancel</button>
        </div>
      ) : (
        <>
          <button type="button" onClick={onStartAdding} className={BUTTON}>Add a place</button>
          <p className="text-xs text-gray-300">You can also press and hold the map. Places are saved in this browser only, and distances are straight lines.</p>
        </>
      )}
    </section>
  )
}
