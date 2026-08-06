import { ArrowLeft, Compass, Loader2, ShieldCheck, Sparkles, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CommunitySidebar } from '@/components/communities/CommunitySidebar'
import { PostCard } from '@/components/feed/PostCard'
import { PostComposer } from '@/components/feed/PostComposer'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageShell } from '@/components/ui/PageShell'
import { useAuth } from '@/context/AuthContext'
import { getCommunityById, getCommunityMembership, joinCommunity, leaveCommunity, subscribeCommunityById } from '@/services/communityService'
import { getCommunityPosts, subscribeCommunityPosts } from '@/services/postService'
import type { Community, CommunityRole } from '@/types/community'
import type { FeedPost } from '@/types/post'
import { useToast } from '@/context/ToastContext'
import { submitReport } from '@/services/moderationService'

export function CommunityPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { showToast } = useToast()
  const [community, setCommunity] = useState<Community | null>(null)
  const [membershipRole, setMembershipRole] = useState<CommunityRole | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingPosts, setLoadingPosts] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [posts, setPosts] = useState<FeedPost[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(true)

  useEffect(() => {
    if (!id) return
    const unsubscribe = subscribeCommunityById(id, (nextCommunity) => {
      setCommunity(nextCommunity)
      setLoading(false)
      if (!nextCommunity) {
        setError('This community could not be found.')
      }
    })

    void loadCommunity(id)
    void loadCommunityPosts(id)
    const unsubPosts = subscribeCommunityPosts(id, 20, (nextPosts) => {
      setPosts((current) => {
        if (!current.length) return nextPosts
        const pinned = current.slice(20)
        return [...nextPosts, ...pinned]
      })
    })

    return () => {
      unsubscribe()
      unsubPosts()
    }
  }, [id])

  const loadCommunity = async (communityId: string) => {
    setLoading(true)
    setError(null)
    try {
      const nextCommunity = await getCommunityById(communityId)
      if (!nextCommunity) {
        setError('This community could not be found.')
        return
      }
      setCommunity(nextCommunity)
      const membership = await getCommunityMembership(communityId)
      setMembershipRole(membership?.role ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load community details.')
      showToast(err instanceof Error ? err.message : 'Unable to load community details.', 'error')
    } finally {
      setLoading(false)
    }
  }

  const loadCommunityPosts = async (communityId: string, cursor?: string) => {
    if (cursor) {
      setLoadingMore(true)
    } else {
      setLoadingPosts(true)
    }
    try {
      const result = await getCommunityPosts(communityId, 6, cursor)
      setPosts((current) => cursor ? [...current, ...result.posts] : result.posts)
      setNextCursor(result.nextCursor)
      setHasMore(result.hasMore)
    } finally {
      setLoadingPosts(false)
      setLoadingMore(false)
    }
  }

  const handleJoin = async () => {
    if (!community) return
    setBusy(true)
    try {
      await joinCommunity(community.id)
      setMembershipRole('member')
      showToast('Join request submitted', 'success')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join this community.')
      showToast(err instanceof Error ? err.message : 'Unable to join this community.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleLeave = async () => {
    if (!community) return
    setBusy(true)
    try {
      await leaveCommunity(community.id)
      setMembershipRole(null)
      showToast('You left the community', 'info')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to leave this community.')
      showToast(err instanceof Error ? err.message : 'Unable to leave this community.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleReportCommunity = async () => {
    if (!community) return
    const reason = window.prompt('Reason for reporting this community')
    if (!reason?.trim()) return
    try {
      await submitReport({
        targetType: 'community',
        targetId: community.id,
        communityId: community.id,
        reason: reason.trim(),
      })
      showToast('Community report submitted.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to report community.', 'error')
    }
  }

  const isOwner = membershipRole === 'owner'
  const isMember = Boolean(membershipRole)

  if (!profile) return null

  if (loading) {
    return (
      <PageShell title="Community" description="Loading the community details." maxWidth="6xl">
        <Card className="flex items-center justify-center gap-3 p-8 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-cyberblue" />
          Loading community...
        </Card>
      </PageShell>
    )
  }

  if (error || !community) {
    return (
      <PageShell title="Community" description="The community you are looking for is not available." maxWidth="6xl">
        <Card className="p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-cyberblue">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-semibold text-slate-900">{error ?? 'Community not found'}</h2>
          <p className="mt-2 text-sm leading-7 text-slate-600">A deeper community experience will be available here once the next feature layer is added.</p>
          <div className="mt-6 flex justify-center">
            <Button variant="secondary" onClick={() => navigate('/communities')}>
              <ArrowLeft className="h-4 w-4" />
              Back to communities
            </Button>
            <Button onClick={() => id && void loadCommunity(id)}>Retry</Button>
          </div>
        </Card>
      </PageShell>
    )
  }

  return (
    <PageShell title={community.name} description={community.description} maxWidth="6xl">
      <div className="grid gap-6 lg:grid-cols-[1.5fr_0.8fr]">
        <div className="space-y-6">
          <Card className="overflow-hidden p-0">
            <div className="h-36 bg-gradient-to-r from-cyberblue/20 via-slate-100 to-cybergreen/10" />
            <div className="p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900">{community.name}</h2>
                  <p className="mt-2 text-sm leading-7 text-slate-600">{community.description}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" onClick={() => navigate('/communities')}>
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </Button>
                  {isMember ? (
                    <Button variant="secondary" onClick={handleLeave} isLoading={busy}>Leave</Button>
                  ) : (
                    <Button onClick={handleJoin} isLoading={busy}>Join community</Button>
                  )}
                  <Button variant="secondary" onClick={handleReportCommunity}>Report community</Button>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-slate-600">
                <span className="rounded-full bg-slate-100 px-3 py-1 font-medium">{community.category}</span>
                <span className="rounded-full bg-slate-100 px-3 py-1 font-medium">{community.visibility}</span>
                <span className="rounded-full bg-slate-100 px-3 py-1 font-medium">{community.memberCount} members</span>
              </div>

              {isOwner || membershipRole === 'moderator' ? (
                <div className="mt-5 flex flex-wrap gap-3">
                  <Button variant="secondary" onClick={() => navigate(`/communities/${community.id}/settings`)}>
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    Settings
                  </Button>
                  <Button variant="secondary" onClick={() => navigate(`/communities/${community.id}/moderation`)}>
                    Review requests
                  </Button>
                  <Button variant="secondary" onClick={() => navigate(`/communities/${community.id}/members`)}>
                    Members
                  </Button>
                </div>
              ) : null}
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Compass className="h-4 w-4 text-cyberblue" />
              Community information
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">Banner</p>
                <p className="mt-2 text-sm text-slate-600">A dedicated banner space is ready for future community branding.</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">Avatar</p>
                <p className="mt-2 text-sm text-slate-600">Community avatars can be added without changing the underlying architecture.</p>
              </div>
            </div>
          </Card>

          <div className="space-y-4">
            <PostComposer onCreated={() => void loadCommunityPosts(community.id)} communityId={community.id} communityName={community.name} placeholder={`Share something with ${community.name}...`} />
            {loadingPosts ? (
              <Card className="flex items-center justify-center gap-3 p-6 text-sm text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin text-cyberblue" />
                Loading community feed...
              </Card>
            ) : null}
            {!loadingPosts && !posts.length ? (
              <Card className="p-6 text-sm text-slate-600">No posts in this community yet. Be the first to start the conversation.</Card>
            ) : null}
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
            {hasMore ? (
              <div className="flex justify-center">
                <Button onClick={() => void loadCommunityPosts(community.id, nextCursor ?? undefined)} isLoading={loadingMore}>Load more</Button>
              </div>
            ) : null}
          </div>
        </div>

        <CommunitySidebar community={community} membershipRole={membershipRole} />
      </div>
    </PageShell>
  )
}
