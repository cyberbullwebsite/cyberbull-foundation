import { collection, doc, getDoc, getDocs, limit, orderBy, query, startAfter } from 'firebase/firestore'
import { db } from '@/config/firebase'

const userProfilesCollection = collection(db, 'userProfiles')
const schoolsCollection = collection(db, 'schools')
const communitiesCollection = collection(db, 'communities')
const postsCollection = collection(db, 'posts')

export interface GlobalSearchFilters {
  type: 'all' | 'students' | 'schools' | 'communities' | 'posts'
  sort: 'newest' | 'alphabetical'
}

export interface GlobalSearchResult {
  students: Array<{ id: string; title: string; subtitle: string; href: string }>
  schools: Array<{ id: string; title: string; subtitle: string; href: string }>
  communities: Array<{ id: string; title: string; subtitle: string; href: string }>
  posts: Array<{ id: string; title: string; subtitle: string; href: string }>
  nextCursor: string | null
  hasMore: boolean
}

export async function runGlobalSearch(term: string, filters: GlobalSearchFilters, pageSize = 12, cursor?: string): Promise<GlobalSearchResult> {
  const normalized = term.trim().toLowerCase()
  let postsQuery = query(postsCollection, orderBy('createdAt', 'desc'), limit(200))
  if (cursor && (filters.type === 'all' || filters.type === 'posts')) {
    const cursorDoc = await getDoc(doc(postsCollection, cursor))
    if (cursorDoc.exists()) {
      postsQuery = query(postsCollection, orderBy('createdAt', 'desc'), startAfter(cursorDoc), limit(200))
    }
  }

  const [studentsSnapshot, schoolsSnapshot, communitiesSnapshot, postsSnapshot] = await Promise.all([
    filters.type === 'all' || filters.type === 'students' ? getDocs(query(userProfilesCollection, orderBy('usernameLower', 'asc'), limit(200))) : Promise.resolve(null),
    filters.type === 'all' || filters.type === 'schools' ? getDocs(query(schoolsCollection, orderBy('name', 'asc'), limit(200))) : Promise.resolve(null),
    filters.type === 'all' || filters.type === 'communities' ? getDocs(query(communitiesCollection, orderBy('name', 'asc'), limit(200))) : Promise.resolve(null),
    filters.type === 'all' || filters.type === 'posts' ? getDocs(postsQuery) : Promise.resolve(null),
  ])

  const students = (studentsSnapshot?.docs ?? [])
    .map((entry) => ({ id: entry.id, data: entry.data() }))
    .filter((entry) => String(entry.data.displayName ?? '').toLowerCase().includes(normalized) || String(entry.data.usernameLower ?? '').includes(normalized))
    .slice(0, pageSize)
    .map((entry) => ({ id: entry.id, title: String(entry.data.displayName ?? 'Student'), subtitle: `@${String(entry.data.username ?? '')} • ${String(entry.data.school ?? '')}`, href: `/students/${entry.id}` }))

  const schools = (schoolsSnapshot?.docs ?? [])
    .map((entry) => ({ id: entry.id, data: entry.data() }))
    .filter((entry) => String(entry.data.name ?? '').toLowerCase().includes(normalized) || String(entry.data.city ?? '').toLowerCase().includes(normalized))
    .slice(0, pageSize)
    .map((entry) => ({ id: entry.id, title: String(entry.data.name ?? 'School'), subtitle: `${String(entry.data.city ?? '')}, ${String(entry.data.country ?? '')}`, href: '/school-registration' }))

  const communities = (communitiesSnapshot?.docs ?? [])
    .map((entry) => ({ id: entry.id, data: entry.data() }))
    .filter((entry) => String(entry.data.name ?? '').toLowerCase().includes(normalized) || String(entry.data.description ?? '').toLowerCase().includes(normalized))
    .slice(0, pageSize)
    .map((entry) => ({ id: entry.id, title: String(entry.data.name ?? 'Community'), subtitle: String(entry.data.school ?? ''), href: `/communities/${entry.id}` }))

  const posts = (postsSnapshot?.docs ?? [])
    .map((entry) => ({ id: entry.id, data: entry.data() }))
    .filter((entry) => String(entry.data.body ?? '').toLowerCase().includes(normalized) || String(entry.data.caption ?? '').toLowerCase().includes(normalized))
    .slice(0, pageSize)
    .map((entry) => ({ id: entry.id, title: String(entry.data.authorName ?? 'Student post'), subtitle: String(entry.data.body ?? '').slice(0, 120), href: '/feed' }))

  const maxSource = Math.max(students.length, schools.length, communities.length, posts.length)
  const hasMore = maxSource >= pageSize
  const nextCursor = postsSnapshot?.docs[Math.min(pageSize - 1, (postsSnapshot?.docs.length ?? 1) - 1)]?.id ?? null

  return {
    students,
    schools,
    communities,
    posts,
    nextCursor,
    hasMore,
  }
}
