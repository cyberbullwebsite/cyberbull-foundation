import { Compass } from 'lucide-react'
import { Card } from '@/components/ui/Card'

type CommunityEmptyStateProps = {
  title: string
  description: string
}

export function CommunityEmptyState({ title, description }: CommunityEmptyStateProps) {
  return (
    <Card className="p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-cyberblue">
        <Compass className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-xl font-semibold text-slate-900">{title}</h2>
      <p className="mt-2 text-sm leading-7 text-slate-600">{description}</p>
    </Card>
  )
}
