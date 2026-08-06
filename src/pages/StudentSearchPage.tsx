import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { StudentSearchResults } from '@/components/profile/StudentSearchResults'
import { ProfileCard } from '@/components/profile/ProfileCard'
import { Input } from '@/components/ui/Input'
import { PageShell } from '@/components/ui/PageShell'
import { useAuth } from '@/context/AuthContext'
import { getProfileCommunities } from '@/services/profileService'
import { searchStudents } from '@/services/userSearchService'
import type { Community } from '@/types/community'
import type { StudentSearchFilters, StudentSearchResult } from '@/types/profile'

const defaultFilters: StudentSearchFilters = {
  sameSchoolOnly: false,
  communityId: '',
  yearClass: '',
}

export function StudentSearchPage() {
  const { profile } = useAuth()
  const [term, setTerm] = useState('')
  const [filters, setFilters] = useState<StudentSearchFilters>(defaultFilters)
  const [results, setResults] = useState<StudentSearchResult[]>([])
  const [communities, setCommunities] = useState<Community[]>([])
  const [loading, setLoading] = useState(false)
  const [cursor, setCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)

  useEffect(() => {
    if (!profile?.uid) return

    const loadContext = async () => {
      const nextCommunities = await getProfileCommunities(profile.uid, 20)
      setCommunities(nextCommunities)
      await runSearch(false)
    }

    void loadContext()
  }, [profile?.uid])

  const runSearch = async (loadMore: boolean) => {
    setLoading(true)
    try {
      const page = await searchStudents({
        term,
        filters,
        pageSize: 12,
        cursor: loadMore ? cursor ?? undefined : undefined,
      })

      setResults((current) => (loadMore ? [...current, ...page.results] : page.results))
      setCursor(page.nextCursor)
      setHasMore(page.hasMore)
    } finally {
      setLoading(false)
    }
  }

  return (
    <PageShell title="Student Discovery" description="Search students across CyberBull using campus-relevant filters." maxWidth="6xl">
      <div className="grid gap-6 xl:grid-cols-[340px_1fr]">
        <ProfileCard title="Search and filters">
          <div className="space-y-4">
            <Input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search by username, display name, school, interest"
              leftIcon={<Search className="h-4 w-4" />}
            />

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={filters.sameSchoolOnly}
                onChange={(event) => setFilters((current) => ({ ...current, sameSchoolOnly: event.target.checked }))}
              />
              Same school only
            </label>

            <div>
              <label className="text-sm font-medium text-slate-700">Same community</label>
              <select
                className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                value={filters.communityId}
                onChange={(event) => setFilters((current) => ({ ...current, communityId: event.target.value }))}
              >
                <option value="">Any community</option>
                {communities.map((community) => (
                  <option key={community.id} value={community.id}>{community.name}</option>
                ))}
              </select>
            </div>

            <Input
              value={filters.yearClass}
              onChange={(event) => setFilters((current) => ({ ...current, yearClass: event.target.value }))}
              placeholder="Same year/class"
            />

            <button onClick={() => void runSearch(false)} className="cyber-button-primary w-full">Run search</button>
          </div>
        </ProfileCard>

        <StudentSearchResults students={results} loading={loading} hasMore={hasMore} onLoadMore={async () => runSearch(true)} />
      </div>
    </PageShell>
  )
}
