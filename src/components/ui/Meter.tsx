/** Labelled usage bar. The number is always visible, so colour is not the only cue. */
export function Meter({ label, value }: { label: string; value: number | null }) {
  const percent = value === null ? null : Math.round(value * 100)
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-gray-300">{label}</span>
        <span className="tabular-nums text-gray-200">{percent === null ? 'No data' : `${percent}%`}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-r-full bg-primary-400" style={{ width: `${percent ?? 0}%` }} />
      </div>
    </div>
  )
}
