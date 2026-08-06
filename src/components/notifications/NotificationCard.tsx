import { Clock3, Trash2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { NotificationItem } from '@/types/notification'
import { Button } from '@/components/ui/Button'

interface NotificationCardProps {
  notification: NotificationItem
  onOpen: (notification: NotificationItem) => void
  onMarkRead: (id: string) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

export function NotificationCard({ notification, onOpen, onMarkRead, onDelete }: NotificationCardProps) {
  return (
    <div className={cn('rounded-2xl border p-4 transition', notification.read ? 'border-slate-200 bg-white' : 'border-cyberblue/30 bg-cyberblue/5')}>
      <button onClick={() => onOpen(notification)} className="w-full text-left">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">{notification.title}</p>
            <p className="mt-1 text-sm text-slate-600">{notification.body}</p>
          </div>
          {!notification.read ? <span className="mt-1 h-2.5 w-2.5 rounded-full bg-cyberblue" /> : null}
        </div>
        <div className="mt-2 flex items-center gap-1 text-xs text-slate-500">
          <Clock3 className="h-3.5 w-3.5" />
          {notification.createdAt ? notification.createdAt.toLocaleString() : 'Now'}
        </div>
      </button>
      <div className="mt-3 flex flex-wrap gap-2">
        {!notification.read ? (
          <Button variant="secondary" onClick={() => void onMarkRead(notification.id)}>Mark read</Button>
        ) : null}
        <Button variant="secondary" onClick={() => void onDelete(notification.id)}>
          <Trash2 className="h-4 w-4" />
          Delete
        </Button>
      </div>
    </div>
  )
}
