import { Search, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CommunityCard } from '@/components/communities/CommunityCard'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { PageShell } from '@/components/ui/PageShell'
import { useAuth } from '@/context/AuthContext'
import { getCommunities, getCommunityMembership, joinCommunity, leaveCommunity, searchCommunities, subscribeCommunities } from '@/services/communityService'
import type { Community, CommunityCategory, CommunityFilters, CommunityRole, CommunityVisibility } from '@/types/community'
import { useToast } from '@/context/ToastContext'

const categories: Array<CommunityCategory | 'all'> = ['all', 'study', 'social', 'clubs', 'sports', 'arts', 'events', 'gaming', 'wellbeing', 'misc']
const visibilities: Array<CommunityVisibility | 'all'> = ['all', 'public', 'private', 'school-only']

export function CommunitiesPage() {
  const { profile } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [communities, setCommunities] = useState<Community[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<CommunityCategory | 'all'>('all')
  const [selectedVisibility, setSelectedVisibility] = useState<CommunityVisibility | 'all'>('all')
  const [busyCommunityId, setBusyCommunityId] = useState<string | null>(null)
  const [membershipMap, setMembershipMap] = useState<Record<string, CommunityRole | null>>({})

  useEffect(() => {
    void loadCommunities({ school: profile?.school, category: selectedCategory === 'all' ? undefined : selectedCategory, visibility: selectedVisibility === 'all' ? undefined : selectedVisibility })

    if (!profile?.school) return
    const unsubscribe = subscribeCommunities({ school: profile.school, category: selectedCategory, visibility: selectedVisibility }, (nextCommunities) => {
      if (!search.trim()) {
        setCommunities(nextCommunities)
      }
    })

    return () => unsubscribe()
  }, [profile?.school, selectedCategory, selectedVisibility])

  const loadCommunities = async (nextFilters?: CommunityFilters) => {
    if (!profile?.school) {
      setCommunities([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const nextCommunities = search.trim()
        ? await searchCommunities(search.trim(), profile.school)
        : await getCommunities(nextFilters ?? { school: profile.school, category: selectedCategory === 'all' ? undefined : selectedCategory, visibility: selectedVisibility === 'all' ? undefined : selectedVisibility })
      setCommunities(nextCommunities)
      const memberships: Record<string, CommunityRole | null> = {}
      for (const community of nextCommunities) {
        const membership = await getCommunityMembership(community.id)
        memberships[community.id] = membership?.role ?? null
      }
      setMembershipMap(memberships)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load communities.')
      showToast(err instanceof Error ? err.message : 'Unable to load communities.', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleFilter = async () => {
    await loadCommunities({ school: profile?.school, category: selectedCategory === 'all' ? undefined : selectedCategory, visibility: selectedVisibility === 'all' ? undefined : selectedVisibility })
  }

  const handleJoin = async (communityId: string) => {
    try {
      setBusyCommunityId(communityId)
      await joinCommunity(communityId)
      setMembershipMap((current) => ({ ...current, [communityId]: 'member' }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join this community.')
      showToast(err instanceof Error ? err.message : 'Unable to join this community.', 'error')
    } finally {
      setBusyCommunityId(null)
    }
  }

  const handleLeave = async (communityId: string) => {
    try {
      setBusyCommunityId(communityId)
      await leaveCommunity(communityId)
      setMembershipMap((current) => ({ ...current, [communityId]: null }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to leave this community.')
      showToast(err instanceof Error ? err.message : 'Unable to leave this community.', 'error')
    } finally {
      setBusyCommunityId(null)
    }
  }

  const emptyState = useMemo(() => {
    if (loading) {
      return {
        title: 'Loading communities',
        description: 'We are gathering the communities available to your school community.',
      }
    }
    if (error) {
      return {
        title: 'We could not load communities',
        description: error,
      }
    }
    return {
      title: 'No communities yet',
      description: 'Communities will appear here once they are created for your school community.',
    }
  }, [loading, error])

  if (!profile) return null

  return (
    <PageShell title="Communities" description="A private campus foundation for student communities, clubs, and shared interests." maxWidth="6xl">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex-1">
            <label className="text-sm font-medium text-slate-700" htmlFor="community-search">Search communities</label>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
              <Search className="h-4 w-4 text-slate-400" />
              <Input id="community-search" className="border-0 bg-transparent px-0 py-0 shadow-none focus:ring-0" placeholder="Search by name, category, or tag" value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => navigate('/communities/new')}>Create community</Button>
            <select value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value as CommunityCategory | 'all')} className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
              {categories.map((value) => <option key={value} value={value}>{value === 'all' ? 'All categories' : value}</option>)}
            </select>
            <select value={selectedVisibility} onChange={(event) => setSelectedVisibility(event.target.value as CommunityVisibility | 'all')} className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
              {visibilities.map((value) => <option key={value} value={value}>{value === 'all' ? 'Any visibility' : value}</option>)}
            </select>
            <Button onClick={handleFilter}>Apply filters</Button>
          </div>
        </div>
      </Card>

      {loading || !communities.length ? (
        <Card className="p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-cyberblue">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-semibold text-slate-900">{emptyState.title}</h2>
          <p className="mt-2 text-sm leading-7 text-slate-600">{emptyState.description}</p>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {communities.map((community) => (
            <CommunityCard key={community.id} community={community} membershipRole={membershipMap[community.id] ?? null} onJoin={handleJoin} onLeave={handleLeave} isBusy={busyCommunityId === community.id} />
          ))}
        </div>
      )}
    </PageShell>
  )
}
