import { Compass, LogOut, MessageCircleMore, Sparkles, Users, CalendarDays, Store, Gamepad2, BookOpenCheck, BellRing } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageShell } from '@/components/ui/PageShell'
import { MessageBadge } from '@/components/notifications/MessageBadge'
import { NotificationBadge } from '@/components/notifications/NotificationBadge'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import { generateCyberBullUsername } from '@/lib/authIdentity'

const hubHighlights = [
  { title: 'Communities', description: 'Gather around the places that matter most to your school life.', icon: Users },
  { title: 'Friends', description: 'See who is around and stay close to your circle.', icon: MessageCircleMore },
  { title: 'Events', description: 'Keep an eye on what is happening this week.', icon: CalendarDays },
  { title: 'Marketplace', description: 'Buy, sell, and swap what your campus community needs.', icon: Store },
  { title: 'Games', description: 'Take a break and enjoy light campus-side fun.', icon: Gamepad2 },
  { title: 'Study tools', description: 'Find study groups and useful tools without leaving the hub.', icon: BookOpenCheck },
]

export function DashboardPage() {
  const { profile, logout, canAccessAdmin } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()

  useEffect(() => {
    document.title = 'CyberBull - Dashboard'
  }, [])

  const username = useMemo(() => {
    if (!profile) return ''
    return generateCyberBullUsername(profile.firstName, profile.lastName)
  }, [profile?.firstName, profile?.lastName])

  if (!profile) return null

  const onLogout = async () => {
    await logout()
    navigate('/auth')
  }

  return (
    <PageShell
      title={t.dashboard.title}
      description="A daily student hub built around communities, connection, and campus life."
      actions={
        <Button variant="secondary" onClick={onLogout}>
          <LogOut className="h-4 w-4" />
          {t.dashboard.logout}
        </Button>
      }
      maxWidth="6xl"
    >
      <div className="grid gap-6 xl:grid-cols-[1.4fr_0.9fr]">
        <Card className="p-6 sm:p-8">
          <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-[24px] border border-slate-200 bg-slate-50/80 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cyberblue/10 text-cyberblue">
                  <Sparkles className="h-7 w-7" />
                </div>
                <div>
                  <p className="text-sm text-slate-500">{t.dashboard.welcome}</p>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    {profile.firstName} {profile.lastName}
                  </h2>
                </div>
              </div>
              <Badge className="w-fit bg-cyberblue/10 text-cyberblue">{profile.school || 'Campus ready'}</Badge>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <InfoCard label={t.dashboard.domain} value={profile.school || '—'} icon={<Compass className="h-4 w-4" />} />
              <InfoCard label={t.dashboard.username} value={username || '—'} icon={<Users className="h-4 w-4" />} />
              <InfoCard label={t.dashboard.role} value={<Badge>{profile.role}</Badge>} icon={<Sparkles className="h-4 w-4" />} />
            </div>

            <div className="rounded-[24px] border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <BellRing className="h-4 w-4 text-cyberblue" />
                What is coming next
              </div>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                The dashboard is becoming the home base for communities, friends, events, clubs, tools, and everyday student life. More modules are being prepared behind the scenes so the experience can grow without losing its identity.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button onClick={() => navigate('/feed')}>Open CyberFeed</Button>
                <Button variant="secondary" onClick={() => navigate('/school-registration')}>Register a school</Button>
                <Button onClick={() => navigate('/communities')}>Go to communities</Button>
                <Button variant="secondary" onClick={() => navigate('/contacts')}>Open contacts</Button>
                <Button variant="secondary" onClick={() => navigate('/messages')}><MessageBadge /></Button>
                <Button variant="secondary" onClick={() => navigate('/notifications')}><NotificationBadge /></Button>
                <Button variant="secondary" onClick={() => navigate('/search')}>Global search</Button>
                <Button variant="secondary" onClick={() => navigate('/students')}>Discover students</Button>
                {canAccessAdmin ? (
                  <Button variant="secondary" onClick={() => navigate('/school-review')}>Review school requests</Button>
                ) : null}
                <Button variant="secondary" onClick={() => navigate('/profile')}>View profile</Button>
              </div>
            </div>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-6">
            <h3 className="text-lg font-bold text-slate-900">Student hub preview</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Every future module will support the same idea: a private online campus built by students, for students.
            </p>
            <div className="mt-5 grid gap-3">
              {hubHighlights.map((item) => {
                const Icon = item.icon
                return (
                  <div key={item.title} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                      <Icon className="h-4 w-4 text-cyberblue" />
                      {item.title}
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{item.description}</p>
                  </div>
                )
              })}
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="text-lg font-bold text-slate-900">{t.dashboard.account}</h3>
            <div className="mt-5 space-y-4">
              <MiniRow label={t.dashboard.firstName} value={profile.firstName} />
              <MiniRow label={t.dashboard.lastName} value={profile.lastName} />
              <MiniRow label={t.dashboard.domain} value={profile.school || '—'} />
              <MiniRow label={t.dashboard.language} value={profile.language} />
              <MiniRow label={t.dashboard.theme} value={profile.theme} />
              <MiniRow label={t.dashboard.passwordChanged} value={profile.passwordChanged ? 'Ja' : 'Nee'} />
              <MiniRow label={t.dashboard.status} value={<Badge className="bg-emerald-50 text-emerald-700">{profile.accountStatus}</Badge>} />
            </div>
          </Card>
        </div>
      </div>
    </PageShell>
  )
}

function InfoCard({ label, value, icon }: { label: string; value: React.ReactNode; icon: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2 text-slate-500">
        {icon}
        <span className="text-sm">{label}</span>
      </div>
      <div className="mt-3 text-sm font-semibold text-slate-900">{value}</div>
    </div>
  )
}

function MiniRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3 last:border-0 last:pb-0">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="text-sm font-medium text-slate-900">{value}</span>
    </div>
  )
}
