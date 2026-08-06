import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Loader2, ShieldAlert, UserMinus } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageShell } from '@/components/ui/PageShell'
import { useAuth } from '@/context/AuthContext'
import { getCommunityById, getCommunityMembers, getCommunityMembership, removeMember } from '@/services/communityService'
import type { Community, CommunityMember, CommunityRole } from '@/types/community'

export function CommunityMembersPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const [community, setCommunity] = useState<Community | null>(null)
  const [membershipRole, setMembershipRole] = useState<CommunityRole | null>(null)
  const [members, setMembers] = useState<CommunityMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyUid, setBusyUid] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    void loadData(id)
  }, [id])

  const loadData = async (communityId: string) => {
    setLoading(true)
    setError(null)
    try {
      const nextCommunity = await getCommunityById(communityId)
      if (!nextCommunity) {
        setError('Community not found.')
        return
      }
      setCommunity(nextCommunity)
      const membership = await getCommunityMembership(communityId)
      setMembershipRole(membership?.role ?? null)
      const nextMembers = await getCommunityMembers(communityId)
      setMembers(nextMembers)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load members.')
    } finally {
      setLoading(false)
    }
  }

  const canManage = useMemo(() => membershipRole === 'owner' || membershipRole === 'moderator', [membershipRole])

  const handleRemove = async (uid: string) => {
    if (!community) return
    const confirmed = window.confirm('Remove this member from the community?')
    if (!confirmed) return
    setBusyUid(uid)
    try {
      await removeMember(community.id, uid, { notifyRemoval: true })
      await loadData(community.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove member.')
    } finally {
      setBusyUid(null)
    }
  }

  if (!profile) return null

  return (
    <PageShell title="Community members" description="See who belongs to this community." maxWidth="4xl" actions={
      <Button variant="secondary" onClick={() => navigate(`/communities/${id}`)}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back
      </Button>
    }>
      <Card className="p-6 sm:p-8">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading members...
          </div>
        ) : error ? (
          <p className="text-sm text-rose-600">{error}</p>
        ) : (
          <div className="space-y-4">
            {members.map((member) => (
              <div key={`${member.uid}-${member.role}`} className="flex flex-col gap-3 rounded-3xl border border-slate-200 bg-slate-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => navigate(`/students/${member.uid}`)} className="text-base font-semibold text-slate-900 hover:text-cyberblue">{member.uid}</button>
                    <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium uppercase tracking-wide text-slate-600">{member.role}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">Joined {member.joinedAt ? new Date(member.joinedAt).toLocaleDateString() : 'recently'}</p>
                </div>
                {canManage && member.uid !== profile.uid ? (
                  <Button variant="secondary" onClick={() => handleRemove(member.uid)} isLoading={busyUid === member.uid}>
                    <UserMinus className="mr-2 h-4 w-4" />
                    Remove
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>
    </PageShell>
  )
}
