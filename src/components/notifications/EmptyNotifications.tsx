import { BellOff } from 'lucide-react'
import { Card } from '@/components/ui/Card'

export function EmptyNotifications({ unreadOnly }: { unreadOnly: boolean }) {
  return (
    <Card className="p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-cyberblue">
        <BellOff className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-lg font-semibold text-slate-900">No notifications</h3>
      <p className="mt-2 text-sm text-slate-600">
        {unreadOnly ? 'You are fully caught up. No unread notifications remain.' : 'Your notification inbox is empty for now.'}
      </p>
    </Card>
  )
}
