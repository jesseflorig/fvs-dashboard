import type { ReactNode } from 'react'

interface CardProps {
  title: string
  icon?: ReactNode
  action?: ReactNode
  className?: string
  children: ReactNode
}

export function Card({ title, icon, action, className = '', children }: CardProps) {
  return (
    <section className={`flex flex-col rounded-3xl glass p-3 ${className}`}>
      <div className="mb-2 flex items-start justify-between gap-3 pl-1">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-white">
          {icon}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}
