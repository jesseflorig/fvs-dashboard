import type { Person, PresenceStatus } from '../../types/presence'
import { StatusLabel, type StatusTone } from './StatusLabel'

const STATUS_LABELS: Record<PresenceStatus, { text: string; tone: StatusTone }> = {
  home: { text: 'Home', tone: 'good' },
  away: { text: 'Away', tone: 'neutral' },
  unknown: { text: 'No data', tone: 'warning' },
}

export function PersonCard({ person }: { person: Person }) {
  const { text, tone } = STATUS_LABELS[person.status]
  return (
    <div className="flex items-center gap-3 rounded-2xl glass-tile p-4">
      <img src={person.avatarUrl} alt="" className="size-12 shrink-0 rounded-full bg-gray-700 object-cover" />
      <div className="min-w-0">
        <h3 className="truncate font-semibold text-white">{person.name}</h3>
        <StatusLabel tone={tone}>{text}</StatusLabel>
      </div>
    </div>
  )
}
