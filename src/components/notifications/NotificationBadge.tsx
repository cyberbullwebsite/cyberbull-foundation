import { useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { subscribeUnreadNotificationsCount } from '@/services/notificationService'

interface NotificationBadgeProps {
  label?: string
}

export function NotificationBadge({ label = 'Notifications' }: NotificationBadgeProps) {
  const { profile } = useAuth()
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!profile?.uid) {
      setCount(0)
      return
    }

    const unsubscribe = subscribeUnreadNotificationsCount(profile.uid, setCount)
    return () => unsubscribe()
  }, [profile?.uid])

  return (
    <span className="inline-flex items-center gap-2">
      <Bell className="h-4 w-4" />
      {label} ({count})
    </span>
  )
}
