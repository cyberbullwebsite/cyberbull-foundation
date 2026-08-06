import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type PageShellProps = {
  title: string
  description?: string
  children: ReactNode
  actions?: ReactNode
  className?: string
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl' | '6xl'
}

const maxWidthClassMap = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '4xl': 'max-w-4xl',
  '6xl': 'max-w-6xl',
} as const

export function PageShell({ title, description, children, actions, className, maxWidth = '4xl' }: PageShellProps) {
  return (
    <div className="cyber-shell min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <div className={cn('mx-auto flex w-full flex-col gap-6', maxWidthClassMap[maxWidth], className)}>
        <div className="flex flex-col gap-3 rounded-[28px] border border-white/80 bg-white/90 px-5 py-5 shadow-soft-lg backdrop-blur sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-cyberblue">CyberBull</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            {description ? <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
        </div>
        {children}
      </div>
    </div>
  )
}
