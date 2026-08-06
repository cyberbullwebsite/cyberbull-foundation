import { useNavigate } from 'react-router-dom'
import { ProfileCard } from '@/components/profile/ProfileCard'
import { InterestTags } from '@/components/profile/InterestTags'
import { Button } from '@/components/ui/Button'
import type { StudentSearchResult } from '@/types/profile'

interface StudentSearchResultsProps {
  students: StudentSearchResult[]
  loading: boolean
  hasMore: boolean
  onLoadMore: () => Promise<void>
}

export function StudentSearchResults({ students, loading, hasMore, onLoadMore }: StudentSearchResultsProps) {
  const navigate = useNavigate()

  return (
    <ProfileCard title="Students">
      <div className="space-y-3">
        {students.map((student) => (
          <button
            key={student.uid}
            onClick={() => navigate(`/students/${student.uid}`)}
            className="w-full rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-left transition hover:bg-slate-100"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">{student.displayName}</p>
                <p className="text-xs text-cyberblue">@{student.username}</p>
                <p className="mt-1 text-xs text-slate-600">{student.school}{student.yearClass ? ` • ${student.yearClass}` : ''}</p>
              </div>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-600">{student.mutualContacts} mutual</span>
            </div>
            <div className="mt-3">
              <InterestTags interests={student.interests} emptyText="No interests shared yet." />
            </div>
          </button>
        ))}

        {!students.length && !loading ? (
          <p className="text-sm text-slate-600">No students matched the current search and filters.</p>
        ) : null}

        {hasMore ? (
          <div className="flex justify-center">
            <Button onClick={() => void onLoadMore()} isLoading={loading}>Load more students</Button>
          </div>
        ) : null}
      </div>
    </ProfileCard>
  )
}
