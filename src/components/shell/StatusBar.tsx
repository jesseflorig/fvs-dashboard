import { useEffect, useState } from 'react'

const formatTime = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

export function StatusBar({ title }: { title: string }) {
  const [time, setTime] = useState(formatTime)

  useEffect(() => {
    const timer = setInterval(() => setTime(formatTime()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <header className="flex shrink-0 items-baseline justify-between px-6 pb-2 pt-5">
      <h1 className="text-2xl font-semibold text-white">{title}</h1>
      <time className="text-xl font-medium tabular-nums text-white">{time}</time>
    </header>
  )
}
