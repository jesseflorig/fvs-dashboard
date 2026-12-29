interface SegmentedControlProps<T extends string> {
  label: string
  options: { id: T; label: string }[]
  value: T
  onChange: (value: T) => void
  className?: string
}

export function SegmentedControl<T extends string>({ label, options, value, onChange, className = '' }: SegmentedControlProps<T>) {
  return (
    <div role="group" aria-label={label} className={`grid auto-cols-fr grid-flow-col rounded-full bg-gray-800 p-1 ${className}`}>
      {options.map(option => (
        <button key={option.id} type="button" aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={`min-h-11 cursor-pointer rounded-full font-medium ${value === option.id ? 'bg-white text-gray-900' : 'text-gray-300'}`}>
          {option.label}
        </button>
      ))}
    </div>
  )
}
