import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { PageShell } from '@/components/ui/PageShell'
import { runGlobalSearch, type GlobalSearchFilters } from '@/services/globalSearchService'
import { useToast } from '@/context/ToastContext'

const recentStorageKey = 'cyberbull:global-search:recent'

export function GlobalSearchPage() {
  const { showToast } = useToast()
  const [term, setTerm] = useState('')
  const [filters, setFilters] = useState<GlobalSearchFilters>({ type: 'all', sort: 'newest' })
  const [results, setResults] = useState<Awaited<ReturnType<typeof runGlobalSearch>> | null>(null)
  const [loading, setLoading] = useState(false)
  const [cursor, setCursor] = useState<string | null>(null)
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    const raw = localStorage.getItem(recentStorageKey)
    if (!raw) return []
    try {
      return JSON.parse(raw) as string[]
    } catch {
      return []
    }
  })

  const groups = useMemo(() => {
    if (!results) return [] as Array<{ title: string; entries: Array<{ id: string; title: string; subtitle: string; href: string }> }>
    return [
      { title: 'Students', entries: results.students },
      { title: 'Schools', entries: results.schools },
      { title: 'Communities', entries: results.communities },
      { title: 'Posts', entries: results.posts },
    ].filter((group) => group.entries.length)
  }, [results])

  const saveRecent = (value: string) => {
    const next = [value, ...recentSearches.filter((entry) => entry !== value)].slice(0, 8)
    setRecentSearches(next)
    localStorage.setItem(recentStorageKey, JSON.stringify(next))
  }

  const executeSearch = async (loadMore = false) => {
    if (!term.trim()) return
    setLoading(true)
    try {
      const next = await runGlobalSearch(term, filters, 12, loadMore ? cursor ?? undefined : undefined)
      setResults((current) => {
        if (!loadMore || !current) return next
        return {
          students: [...current.students, ...next.students],
          schools: [...current.schools, ...next.schools],
          communities: [...current.communities, ...next.communities],
          posts: [...current.posts, ...next.posts],
          nextCursor: next.nextCursor,
          hasMore: next.hasMore,
        }
      })
      setCursor(next.nextCursor)
      saveRecent(term.trim())
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to run global search.', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <PageShell title="Global Search" description="Search students, schools, communities, and posts from one place." maxWidth="6xl">
      <Card className="p-5">
        <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto_auto]">
          <Input value={term} onChange={(event) => setTerm(event.target.value)} leftIcon={<Search className="h-4 w-4" />} placeholder="Search across CyberBull" />
          <select value={filters.type} onChange={(event) => setFilters((current) => ({ ...current, type: event.target.value as GlobalSearchFilters['type'] }))} className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
            <option value="all">All types</option>
            <option value="students">Students</option>
            <option value="schools">Schools</option>
            <option value="communities">Communities</option>
            <option value="posts">Posts</option>
          </select>
          <select value={filters.sort} onChange={(event) => setFilters((current) => ({ ...current, sort: event.target.value as GlobalSearchFilters['sort'] }))} className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
            <option value="newest">Newest</option>
            <option value="alphabetical">Alphabetical</option>
          </select>
          <Button onClick={() => void executeSearch(false)} isLoading={loading}>Search</Button>
        </div>

        {recentSearches.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {recentSearches.map((entry) => (
              <button key={entry} onClick={() => { setTerm(entry); void executeSearch(false) }} className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100">
                {entry}
              </button>
            ))}
          </div>
        ) : null}
      </Card>

      <div className="space-y-4">
        {!groups.length && term ? (
          <Card className="p-6 text-sm text-slate-600">No results found. Try another keyword or filter.</Card>
        ) : null}

        {groups.map((group) => (
          <Card key={group.title} className="p-5">
            <h3 className="text-base font-semibold text-slate-900">{group.title}</h3>
            <div className="mt-3 space-y-2">
              {group.entries.map((entry) => (
                <Link key={`${group.title}-${entry.id}`} to={entry.href} className="block rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 hover:bg-slate-100">
                  <p className="text-sm font-semibold text-slate-900">{entry.title}</p>
                  <p className="text-xs text-slate-600">{entry.subtitle}</p>
                </Link>
              ))}
            </div>
          </Card>
        ))}

        {results?.hasMore ? (
          <div className="flex justify-center">
            <Button onClick={() => void executeSearch(true)} isLoading={loading}>Load more</Button>
          </div>
        ) : null}
      </div>
    </PageShell>
  )
}
