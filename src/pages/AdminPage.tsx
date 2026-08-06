import { Activity, AlertTriangle, ArrowRight, Search, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { PageShell } from '@/components/ui/PageShell'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import {
  createImpersonationSession,
  createPlatformAnnouncement,
  getModerationLogs,
  getOwnerSearchResult,
  setMaintenanceMode,
  subscribePlatformStats,
  subscribeReportsQueue,
  type PlatformStats,
} from '@/services/adminService'

type SearchGroup = {
  schools: Array<{ id: string; name?: string; domain?: string }>
  users: Array<{ id: string; firstName?: string; lastName?: string; email?: string; role?: string }>
  communities: Array<{ id: string; name?: string; school?: string }>
}

type ModerationLogEntry = {
  id: string
  action?: string
  actorUid?: string
  createdAt?: { seconds?: number }
}

export function AdminPage() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { showToast } = useToast()
  const isOwner = profile?.role === 'owner'

  const [stats, setStats] = useState<PlatformStats | null>(null)
  const [reportCount, setReportCount] = useState(0)
  const [loadingSearch, setLoadingSearch] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [searchResults, setSearchResults] = useState<SearchGroup>({ schools: [], users: [], communities: [] })
  const [maintenanceMode, setMaintenanceModeState] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const [impersonateUid, setImpersonateUid] = useState('')
  const [logs, setLogs] = useState<ModerationLogEntry[]>([])

  useEffect(() => {
    const unsubscribeStats = subscribePlatformStats((nextStats) => setStats(nextStats))
    const unsubscribeReports = subscribeReportsQueue((count) => setReportCount(count))
    void getModerationLogs(20).then((entries) => {
      setLogs(entries as ModerationLogEntry[])
    })

    return () => {
      unsubscribeStats()
      unsubscribeReports()
    }
  }, [])

  const statItems = useMemo(() => {
    if (!stats) return []
    return [
      { label: 'Schools', value: stats.schools },
      { label: 'Users', value: stats.users },
      { label: 'Communities', value: stats.communities },
      { label: 'Open reports', value: stats.openReports },
      { label: 'Pending school requests', value: stats.pendingSchoolRequests },
      { label: 'Weekly active users', value: stats.activeUsersApprox },
      { label: 'Suspended schools', value: stats.suspendedSchools },
      { label: 'Banned or suspended users', value: stats.bannedUsers },
    ]
  }, [stats])

  const runOwnerSearch = async () => {
    if (!searchTerm.trim()) return
    setLoadingSearch(true)
    try {
      const result = await getOwnerSearchResult(searchTerm)
      setSearchResults(result as SearchGroup)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to run owner search.', 'error')
    } finally {
      setLoadingSearch(false)
    }
  }

  const toggleMaintenance = async () => {
    if (!isOwner) {
      showToast('Only owners can change maintenance mode.', 'error')
      return
    }
    try {
      const next = !maintenanceMode
      await setMaintenanceMode(next)
      setMaintenanceModeState(next)
      showToast(next ? 'Maintenance mode enabled.' : 'Maintenance mode disabled.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update maintenance mode.', 'error')
    }
  }

  const publishAnnouncement = async () => {
    if (!isOwner) {
      showToast('Only owners can publish announcements.', 'error')
      return
    }
    if (!announcement.trim()) return
    try {
      await createPlatformAnnouncement(announcement.trim())
      setAnnouncement('')
      showToast('Announcement published.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to publish announcement.', 'error')
    }
  }

  const startImpersonation = async () => {
    if (!isOwner || !profile?.uid) {
      showToast('Only owners can create impersonation sessions.', 'error')
      return
    }
    if (!impersonateUid.trim()) return
    try {
      await createImpersonationSession(profile.uid, impersonateUid.trim())
      showToast('Impersonation session created.', 'success')
      setImpersonateUid('')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create impersonation session.', 'error')
    }
  }

  return (
    <PageShell title="Admin" description="Owner control center for moderation, reliability, and platform operations." maxWidth="6xl">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {statItems.map((item) => (
          <Card key={item.label} className="p-4">
            <p className="text-xs uppercase tracking-[0.12em] text-slate-500">{item.label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{item.value}</p>
          </Card>
        ))}
      </div>

      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Operations</h2>
            <p className="mt-2 text-sm text-slate-600">Keep school onboarding, reports, and moderation actions flowing.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => navigate('/school-review')}>
              Review school requests
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button variant="secondary" onClick={() => navigate('/search')}>Open global search</Button>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span className="font-semibold">Open reports queue:</span> {reportCount}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="p-6 sm:p-8">
          <div className="flex items-center gap-2 text-slate-900">
            <Search className="h-4 w-4" />
            <h3 className="text-lg font-semibold">Owner search</h3>
          </div>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Find schools, users, communities" />
            <Button onClick={() => void runOwnerSearch()} isLoading={loadingSearch}>Search</Button>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <ResultGroup title="Schools" items={searchResults.schools.map((item) => `${item.name ?? 'Unknown'} (${item.domain ?? 'no domain'})`)} />
            <ResultGroup title="Users" items={searchResults.users.map((item) => `${item.firstName ?? ''} ${item.lastName ?? ''}`.trim() || item.email || item.id)} />
            <ResultGroup title="Communities" items={searchResults.communities.map((item) => `${item.name ?? 'Unknown'} (${item.school ?? 'no school'})`)} />
          </div>
        </Card>

        <Card className="p-6 sm:p-8">
          <div className="flex items-center gap-2 text-slate-900">
            <ShieldCheck className="h-4 w-4" />
            <h3 className="text-lg font-semibold">Owner controls</h3>
          </div>
          <p className="mt-2 text-sm text-slate-600">Sensitive controls are restricted to owner accounts.</p>

          <div className="mt-4 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-sm font-medium text-slate-800">Maintenance mode: {maintenanceMode ? 'ON' : 'OFF'}</p>
              <Button className="mt-2" variant="secondary" onClick={() => void toggleMaintenance()}>Toggle maintenance</Button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <label className="text-sm font-medium text-slate-700">Platform announcement</label>
              <textarea
                value={announcement}
                onChange={(event) => setAnnouncement(event.target.value)}
                className="mt-2 h-24 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                placeholder="Write announcement for all users"
                aria-label="Platform announcement"
              />
              <Button className="mt-2" onClick={() => void publishAnnouncement()}>Publish announcement</Button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <label className="text-sm font-medium text-slate-700">Impersonation target UID</label>
              <input
                value={impersonateUid}
                onChange={(event) => setImpersonateUid(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                placeholder="Target user UID"
                aria-label="Impersonation target UID"
              />
              <Button className="mt-2" variant="secondary" onClick={() => void startImpersonation()}>Create session</Button>
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-6 sm:p-8">
        <div className="flex items-center gap-2 text-slate-900">
          <Activity className="h-4 w-4" />
          <h3 className="text-lg font-semibold">Recent moderation activity</h3>
        </div>
        {!logs.length ? (
          <p className="mt-3 text-sm text-slate-600">No moderation logs available.</p>
        ) : (
          <div className="mt-4 space-y-2">
            {logs.map((log) => (
              <div key={log.id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                <span className="font-semibold">{log.action ?? 'action'}</span> by {log.actorUid ?? 'unknown'}
              </div>
            ))}
          </div>
        )}

        {!isOwner ? (
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="h-4 w-4" />
            Owner-only controls are visible but protected. You need owner role to execute them.
          </div>
        ) : null}
      </Card>
    </PageShell>
  )
}

function ResultGroup({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      {!items.length ? (
        <p className="mt-2 text-xs text-slate-500">No matches</p>
      ) : (
        <div className="mt-2 space-y-1">
          {items.slice(0, 8).map((item) => (
            <p key={item} className="truncate text-xs text-slate-700">{item}</p>
          ))}
        </div>
      )}
    </div>
  )
}
