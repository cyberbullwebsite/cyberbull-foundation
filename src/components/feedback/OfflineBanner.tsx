import { WifiOff } from 'lucide-react'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'

export function OfflineBanner() {
  const online = useOnlineStatus()

  if (online) return null

  return (
    <div className="fixed left-0 right-0 top-0 z-[90] border-b border-amber-300 bg-amber-50 px-4 py-2 text-amber-900" role="status" aria-live="polite">
      <div className="mx-auto flex max-w-6xl items-center gap-2 text-sm font-medium">
        <WifiOff className="h-4 w-4" />
        You are offline. Some realtime updates may be delayed.
      </div>
    </div>
  )
}
