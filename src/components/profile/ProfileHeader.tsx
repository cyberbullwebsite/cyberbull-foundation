import { UserCircle2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'
import type { UserProfile } from '@/types/profile'

interface ProfileHeaderProps {
  profile: UserProfile
  actions?: ReactNode
}

export function ProfileHeader({ profile, actions }: ProfileHeaderProps) {
  return (
    <Card className="overflow-hidden p-0">
      <div className="h-32 bg-gradient-to-r from-cyberblue/20 via-slate-100 to-cybergreen/10" />
      <div className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-3xl border border-slate-200 bg-white text-cyberblue">
              {profile.profilePicture ? (
                <img src={profile.profilePicture} alt={profile.displayName} className="h-full w-full object-cover" />
              ) : (
                <UserCircle2 className="h-12 w-12" />
              )}
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.12em] text-cyberblue">@{profile.username}</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">{profile.displayName}</h2>
              <p className="mt-1 text-sm text-slate-600">{profile.school}{profile.yearClass ? ` • ${profile.yearClass}` : ''}</p>
              {profile.joinedAt ? (
                <p className="mt-1 text-xs text-slate-500">Joined {profile.joinedAt.toLocaleDateString()}</p>
              ) : null}
            </div>
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      </div>
    </Card>
  )
}
