import { NotificationCard } from '@/components/notifications/NotificationCard'
import { EmptyNotifications } from '@/components/notifications/EmptyNotifications'
import type { NotificationItem } from '@/types/notification'

interface NotificationListProps {
  notifications: NotificationItem[]
  unreadOnly: boolean
  onOpen: (notification: NotificationItem) => void
  onMarkRead: (id: string) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

export function NotificationList({ notifications, unreadOnly, onOpen, onMarkRead, onDelete }: NotificationListProps) {
  if (!notifications.length) {
    return <EmptyNotifications unreadOnly={unreadOnly} />
  }

  return (
    <div className="space-y-3">
      {notifications.map((notification) => (
        <NotificationCard key={notification.id} notification={notification} onOpen={onOpen} onMarkRead={onMarkRead} onDelete={onDelete} />
      ))}
    </div>
  )
}
