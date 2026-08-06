import { CalendarDays, ShieldCheck, Users } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { Community, CommunityRole } from '@/types/community'
import { Link } from 'react-router-dom'

type CommunityCardProps = {
  community: Community
  membershipRole?: CommunityRole | null
  onJoin: (communityId: string) => void
  onLeave: (communityId: string) => void
  isBusy?: boolean
}

function formatVisibility(value: Community['visibility']) {
  return value === 'school-only' ? 'School only' : value === 'private' ? 'Private' : 'Public'
}

export function CommunityCard({ community, membershipRole, onJoin, onLeave, isBusy }: CommunityCardProps) {
  const isMember = Boolean(membershipRole)

  return (
    <Card className="overflow-hidden p-0">
      <div className="h-24 bg-gradient-to-r from-cyberblue/20 via-slate-100 to-cybergreen/10" />
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-semibold text-slate-900">{community.icon} {community.name}</h3>
              <Badge className="bg-slate-100 text-slate-700">{community.category}</Badge>
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-600">{community.description}</p>
          </div>
          <div className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-slate-600">
            {formatVisibility(community.visibility)}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-slate-500">
          <span className="flex items-center gap-2"><Users className="h-4 w-4" /> {community.memberCount} members</span>
          <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4" /> Founded recently</span>
          {community.tags.length ? <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> {community.tags[0]}</span> : null}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link to={`/communities/${community.id}`} className="text-sm font-semibold text-cyberblue transition hover:text-cyberblue/80">
            Open community
          </Link>
          {isMember ? (
            <Button variant="secondary" onClick={() => onLeave(community.id)} isLoading={isBusy}>
              Leave
            </Button>
          ) : (
            <Button onClick={() => onJoin(community.id)} isLoading={isBusy}>
              Join
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}
