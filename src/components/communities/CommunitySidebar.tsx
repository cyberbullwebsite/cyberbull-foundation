import { Compass, ShieldCheck, Sparkles, Users } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import type { Community } from '@/types/community'

type CommunitySidebarProps = {
  community: Community
  membershipRole?: string | null
}

export function CommunitySidebar({ community, membershipRole }: CommunitySidebarProps) {
  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Compass className="h-4 w-4 text-cyberblue" />
          Community overview
        </div>
        <div className="mt-4 space-y-3 text-sm text-slate-600">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
            <span>Visibility</span>
            <span className="font-semibold text-slate-800">{community.visibility}</span>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
            <span>Category</span>
            <span className="font-semibold text-slate-800">{community.category}</span>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
            <span>Members</span>
            <span className="font-semibold text-slate-800">{community.memberCount}</span>
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <ShieldCheck className="h-4 w-4 text-cyberblue" />
          Community rules
        </div>
        <div className="mt-4 space-y-2 text-sm text-slate-600">
          {community.rules.length ? community.rules.map((rule) => <div key={rule} className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">{rule}</div>) : <p>No rules yet. The community owner can add them later.</p>}
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Users className="h-4 w-4 text-cyberblue" />
          Your role
        </div>
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-600">
          {membershipRole ? <span className="font-semibold text-slate-900">{membershipRole}</span> : <span>You are not a member yet.</span>}
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Sparkles className="h-4 w-4 text-cyberblue" />
          Future extensions
        </div>
        <p className="mt-3 text-sm leading-6 text-slate-600">This foundation is ready for posts, moderation, events, marketplace, and more without needing a major rewrite.</p>
      </Card>
    </div>
  )
}
