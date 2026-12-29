import { useEffect, useState, type ReactNode } from 'react'

function formatDate(now: Date): string {
  const part = (options: Intl.DateTimeFormatOptions) => now.toLocaleDateString([], options)
  return `${part({ weekday: 'short' })}, ${now.getDate()} ${part({ month: 'short' })} ${now.getFullYear()}`
}

const formatTime = (now: Date) =>
  now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })

export function StatusBar({ title, children }: { title: string; children?: ReactNode }) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 px-6 pb-2 pt-5 sm:flex-nowrap">
      <h1 className="shrink-0 text-2xl font-semibold text-white">{title}</h1>
      {/* Phones show this on its own row. */}
      <div className="empty:hidden max-sm:order-last max-sm:w-full">{children}</div>
      <time
        dateTime={now.toISOString()}
        className="ml-auto flex shrink-0 flex-col items-end font-medium tabular-nums text-white sm:flex-row sm:items-baseline sm:gap-3"
      >
        <span className="text-sm uppercase text-gray-300 sm:text-base">{formatDate(now)}</span>
        <span className="sm:text-xl">{formatTime(now)}</span>
      </time>
    </header>
  )
}
