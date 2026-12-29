export type StatusTone = 'good' | 'bad' | 'warning' | 'neutral'

const TONES: Record<StatusTone, { text: string; dot: string }> = {
  good: { text: 'text-success-400', dot: 'bg-success-400' },
  bad: { text: 'text-error-400', dot: 'bg-error-400' },
  warning: { text: 'text-warning-400', dot: 'bg-warning-400' },
  neutral: { text: 'text-gray-300', dot: 'bg-gray-400' },
}

interface StatusLabelProps {
  tone: StatusTone
  children: string
  pulse?: boolean
  /** Shows only the circle on phones. Screen readers still get the text. */
  dotOnlyOnPhones?: boolean
}

export function StatusLabel({ tone, children, pulse = false, dotOnlyOnPhones = false }: StatusLabelProps) {
  const { text, dot } = TONES[tone]
  return (
    <span className={`flex shrink-0 items-center gap-1.5 text-sm font-medium ${text}`}>
      <span aria-hidden="true" className={`size-2 rounded-full ${dot} ${pulse ? 'motion-safe:animate-pulse' : ''}`} />
      <span className={dotOnlyOnPhones ? 'sr-only sm:not-sr-only' : ''}>{children}</span>
    </span>
  )
}
