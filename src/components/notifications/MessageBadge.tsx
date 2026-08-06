import { useEffect, useState } from 'react'
import { MessageCircleMore } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { subscribeUnreadMessageNotificationCount } from '@/services/messagingService'

interface MessageBadgeProps {
  label?: string
}

export function MessageBadge({ label = 'Messages' }: MessageBadgeProps) {
  const { profile } = useAuth()
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!profile?.uid) {
      setCount(0)
      return
    }

    const unsubscribe = subscribeUnreadMessageNotificationCount(profile.uid, setCount)
    return () => unsubscribe()
  }, [profile?.uid])

  return (
    <span className="inline-flex items-center gap-2">
      <MessageCircleMore className="h-4 w-4" />
      {label} ({count})
    </span>
  )
}
