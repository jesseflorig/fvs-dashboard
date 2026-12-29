import type { ReactNode } from 'react'

interface CardProps {
  title: string
  /** Shown after the title in quieter text. */
  detail?: string
  icon?: ReactNode
  action?: ReactNode
  className?: string
  children: ReactNode
}

export function Card({ title, detail, icon, action, className = '', children }: CardProps) {
  return (
    <section className={`flex flex-col rounded-3xl glass p-3 ${className}`}>
      <div className="mb-2 flex items-start justify-between gap-3 pl-1">
        <h2 className="flex flex-wrap items-center gap-x-1.5 text-sm font-semibold text-white">
          {icon}
          {title}
          {detail && <span className="text-xs font-normal text-gray-400 tabular-nums">{detail}</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
