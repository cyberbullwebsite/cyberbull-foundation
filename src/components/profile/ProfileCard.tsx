import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'

interface ProfileCardProps {
  title: string
  children: ReactNode
  actions?: ReactNode
}

export function ProfileCard({ title, children, actions }: ProfileCardProps) {
  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
        {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </Card>
  )
}
