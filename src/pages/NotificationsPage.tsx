import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { NotificationList } from '@/components/notifications/NotificationList'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageShell } from '@/components/ui/PageShell'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import {
  clearAllNotifications,
  deleteNotification,
  getNotificationsPage,
  getNotificationSettings,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeNotifications,
  updateNotificationSettings,
} from '@/services/notificationService'
import type { NotificationItem, NotificationSettings } from '@/types/notification'

export function NotificationsPage() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { showToast } = useToast()
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [settings, setSettings] = useState<NotificationSettings | null>(null)
  const [savingSettings, setSavingSettings] = useState(false)

  useEffect(() => {
    if (!profile?.uid) return

    setNotifications([])
    setNextCursor(null)
    setHasMore(false)

    const unsubscribe = subscribeNotifications(profile.uid, unreadOnly, (items) => {
      setNotifications((current) => {
        const seen = new Set(items.map((entry) => entry.id))
        const tail = current.filter((entry) => !seen.has(entry.id))
        return [...items, ...tail]
      })
    })

    void loadSettings(profile.uid)
    return () => unsubscribe()
  }, [profile?.uid, unreadOnly])

  useEffect(() => {
    if (!profile?.uid) return
    void loadPage(false)
  }, [profile?.uid, unreadOnly])

  const unreadCount = useMemo(() => notifications.filter((entry) => !entry.read).length, [notifications])

  const loadSettings = async (uid: string) => {
    try {
      const nextSettings = await getNotificationSettings(uid)
      setSettings(nextSettings)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load notification settings.', 'error')
    }
  }

  const loadPage = async (loadMore: boolean) => {
    if (!profile?.uid) return
    setLoadingMore(true)
    try {
      const page = await getNotificationsPage(profile.uid, 20, loadMore ? nextCursor ?? undefined : undefined, unreadOnly)
      setNotifications((current) => (loadMore ? [...current, ...page.notifications] : page.notifications))
      setHasMore(page.hasMore)
      setNextCursor(page.nextCursor)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load notifications.', 'error')
    } finally {
      setLoadingMore(false)
    }
  }

  const handleOpen = async (notification: NotificationItem) => {
    try {
      if (!notification.read) {
        await markNotificationRead(notification.id)
      }
      navigate(notification.targetPath)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to open notification.', 'error')
    }
  }

  const handleMarkRead = async (id: string) => {
    try {
      await markNotificationRead(id)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to mark as read.', 'error')
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteNotification(id)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete notification.', 'error')
    }
  }

  const handleMarkAllRead = async () => {
    if (!profile?.uid) return
    try {
      await markAllNotificationsRead(profile.uid)
      showToast('All notifications marked as read.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to mark all as read.', 'error')
    }
  }

  const handleClearAll = async () => {
    if (!profile?.uid) return
    try {
      await clearAllNotifications(profile.uid)
      showToast('All notifications cleared.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to clear notifications.', 'error')
    }
  }

  const handleSaveSettings = async () => {
    if (!settings || !profile?.uid) return
    setSavingSettings(true)
    try {
      await updateNotificationSettings(profile.uid, {
        communities: settings.communities,
        cyberfeed: settings.cyberfeed,
        contacts: settings.contacts,
        messages: settings.messages,
        school: settings.school,
        profiles: settings.profiles,
      })
      showToast('Notification preferences saved.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save notification preferences.', 'error')
    } finally {
      setSavingSettings(false)
    }
  }

  if (!profile) return null

  return (
    <PageShell title="Notifications" description="Realtime campus updates across schools, communities, feed, contacts, and private messages." maxWidth="6xl" actions={
      <Button variant="secondary" onClick={() => navigate('/dashboard')}>Back to dashboard</Button>
    }>
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant={unreadOnly ? 'secondary' : 'primary'} onClick={() => setUnreadOnly(false)}>All notifications</Button>
              <Button variant={unreadOnly ? 'primary' : 'secondary'} onClick={() => setUnreadOnly(true)}>Unread only ({unreadCount})</Button>
              <Button variant="secondary" onClick={() => void handleMarkAllRead()}>Mark all as read</Button>
              <Button variant="secondary" onClick={() => void handleClearAll()}>Clear all</Button>
            </div>
          </Card>

          <NotificationList
            notifications={notifications}
            unreadOnly={unreadOnly}
            onOpen={(notification) => void handleOpen(notification)}
            onMarkRead={handleMarkRead}
            onDelete={handleDelete}
          />

          {hasMore ? (
            <div className="flex justify-center">
              <Button onClick={() => void loadPage(true)} isLoading={loadingMore}>Load more</Button>
            </div>
          ) : null}
        </div>

        <Card className="p-5">
          <h3 className="text-base font-semibold text-slate-900">Notification preferences</h3>
          {!settings ? (
            <p className="mt-3 text-sm text-slate-600">Loading settings...</p>
          ) : (
            <div className="mt-4 space-y-3">
              <PreferenceRow label="Communities" checked={settings.communities} onChange={(value) => setSettings({ ...settings, communities: value })} />
              <PreferenceRow label="CyberFeed" checked={settings.cyberfeed} onChange={(value) => setSettings({ ...settings, cyberfeed: value })} />
              <PreferenceRow label="Contacts" checked={settings.contacts} onChange={(value) => setSettings({ ...settings, contacts: value })} />
              <PreferenceRow label="Messages" checked={settings.messages} onChange={(value) => setSettings({ ...settings, messages: value })} />
              <PreferenceRow label="School" checked={settings.school} onChange={(value) => setSettings({ ...settings, school: value })} />
              <PreferenceRow label="Profile views" checked={settings.profiles} onChange={(value) => setSettings({ ...settings, profiles: value })} />
              <Button className="w-full" onClick={() => void handleSaveSettings()} isLoading={savingSettings}>Save preferences</Button>
            </div>
          )}
        </Card>
      </div>
    </PageShell>
  )
}

function PreferenceRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  )
}
