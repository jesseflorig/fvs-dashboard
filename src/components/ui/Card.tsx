import type { ReactNode } from 'react'

interface CardProps {
  title: string
  action?: ReactNode
  className?: string
  children: ReactNode
}

export function Card({ title, action, className = '', children }: CardProps) {
  return (
    <section className={`flex flex-col rounded-3xl bg-gray-900 p-3 ${className}`}>
      <div className="mb-2 flex items-start justify-between gap-3 pl-1">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}
