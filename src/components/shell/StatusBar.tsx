import { useEffect, useState, type ReactNode } from 'react'

const formatTime = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

export function StatusBar({ title, children }: { title: string; children?: ReactNode }) {
  const [time, setTime] = useState(formatTime)

  useEffect(() => {
    const timer = setInterval(() => setTime(formatTime()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <header className="flex shrink-0 items-center gap-4 px-6 pb-2 pt-5">
      <h1 className="shrink-0 text-2xl font-semibold text-white">{title}</h1>
      {children}
      <time className="ml-auto shrink-0 text-xl font-medium tabular-nums text-white">{time}</time>
    </header>
  )
}
