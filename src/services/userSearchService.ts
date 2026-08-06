import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
} from 'firebase/firestore'
import { auth, db } from '@/config/firebase'
import type { StudentSearchInput, StudentSearchPage, StudentSearchResult, UserProfile } from '@/types/profile'
import { getProfileForMention } from '@/services/profileService'

const userProfilesCollection = collection(db, 'userProfiles')
const contactsCollection = collection(db, 'contacts')
const communityMembersCollection = collection(db, 'communityMembers')
const blockedUsersCollection = collection(db, 'blockedUsers')

function chunkValues<T>(values: T[], size: number) {
  const chunks: T[][] = []
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size))
  }
  return chunks
}

function includesTerm(profile: UserProfile, term: string) {
  const normalized = term.trim().toLowerCase()
  if (!normalized) return true
  return (
    profile.usernameLower.includes(normalized) ||
    profile.displayName.toLowerCase().includes(normalized) ||
    profile.school.toLowerCase().includes(normalized) ||
    profile.interests.some((interest) => interest.toLowerCase().includes(normalized))
  )
}

async function getCommunityMemberUidSet(communityId: string, uids: string[]) {
  if (!communityId || !uids.length) return new Set<string>()

  const matchingUids = await Promise.all(
    chunkValues(uids, 30).map(async (chunk) => {
      const snapshot = await getDocs(query(communityMembersCollection, where('communityId', '==', communityId), where('uid', 'in', chunk)))
      return snapshot.docs.map((entry) => String(entry.data().uid ?? '')).filter(Boolean)
    }),
  )

  return new Set(matchingUids.flat())
}

async function getMutualContactCounts(viewerUid: string, targetUids: string[]) {
  const viewerContacts = await getDocs(query(contactsCollection, where('userId', '==', viewerUid), limit(300)))
  const viewerContactIds = viewerContacts.docs.map((entry) => String(entry.data().contactId ?? '')).filter(Boolean)

  const counts = new Map<string, number>(targetUids.map((uid) => [uid, 0]))
  if (!viewerContactIds.length || !targetUids.length) return counts

  const viewerContactChunks = chunkValues(viewerContactIds, 30)

  await Promise.all(
    targetUids.map(async (targetUid) => {
      const snapshots = await Promise.all(
        viewerContactChunks.map((chunk) =>
          getDocs(query(contactsCollection, where('userId', '==', targetUid), where('contactId', 'in', chunk), limit(chunk.length))),
        ),
      )

      counts.set(targetUid, snapshots.reduce((sum, snapshot) => sum + snapshot.size, 0))
    }),
  )

  return counts
}

export async function searchStudents(input: StudentSearchInput): Promise<StudentSearchPage> {
  const viewerUid = auth.currentUser?.uid
  if (!viewerUid) throw new Error('Authentication required.')

  const viewerProfile = await getProfileForMention(viewerUid)
  if (!viewerProfile) throw new Error('Viewer profile not found.')

  const [blockedByViewer, blockedViewer] = await Promise.all([
    getDocs(query(blockedUsersCollection, where('blockerUid', '==', viewerUid), limit(300))),
    getDocs(query(blockedUsersCollection, where('blockedUid', '==', viewerUid), limit(300))),
  ])
  const blockedSet = new Set<string>([
    ...blockedByViewer.docs.map((entry) => String(entry.data().blockedUid ?? '')),
    ...blockedViewer.docs.map((entry) => String(entry.data().blockerUid ?? '')),
  ])

  const constraints = [] as Array<ReturnType<typeof where> | ReturnType<typeof orderBy> | ReturnType<typeof limit> | ReturnType<typeof startAfter>>
  if (input.filters.sameSchoolOnly && viewerProfile.school) {
    constraints.push(where('school', '==', viewerProfile.school))
  }
  if (input.filters.yearClass.trim()) {
    constraints.push(where('yearClass', '==', input.filters.yearClass.trim()))
  }
  constraints.push(orderBy('usernameLower', 'asc'))

  if (input.cursor) {
    const cursorSnapshot = await getDoc(doc(userProfilesCollection, input.cursor))
    if (cursorSnapshot.exists()) constraints.push(startAfter(cursorSnapshot))
  }

  constraints.push(limit(Math.max(10, input.pageSize * 3)))

  const snapshot = await getDocs(query(userProfilesCollection, ...constraints))
  const rawProfiles = snapshot.docs
    .map((entry) => {
      const data = entry.data() as Record<string, unknown>
      const username = typeof data.username === 'string' ? data.username : ''
      const displayName = typeof data.displayName === 'string' ? data.displayName : ''
      return {
        uid: entry.id,
        username,
        usernameLower: typeof data.usernameLower === 'string' ? data.usernameLower : username.toLowerCase(),
        displayName,
        school: typeof data.school === 'string' ? data.school : '',
        yearClass: typeof data.yearClass === 'string' ? data.yearClass : '',
        bio: typeof data.bio === 'string' ? data.bio : '',
        profilePicture: typeof data.profilePicture === 'string' ? data.profilePicture : '',
        interests: Array.isArray(data.interests) ? data.interests.filter((value): value is string => typeof value === 'string') : [],
        joinedAt: null,
        updatedAt: null,
      } as UserProfile
    })
    .filter((profile) => profile.uid !== viewerUid)
    .filter((profile) => !blockedSet.has(profile.uid))
    .filter((profile) => includesTerm(profile, input.term))

  const communityMemberUidSet = input.filters.communityId
    ? await getCommunityMemberUidSet(input.filters.communityId, rawProfiles.map((profile) => profile.uid))
    : null

  const filteredProfiles = rawProfiles
    .filter((profile) => !communityMemberUidSet || communityMemberUidSet.has(profile.uid))
    .slice(0, input.pageSize + 1)

  const visibleSlice = filteredProfiles.slice(0, input.pageSize)
  const mutualContactCounts = await getMutualContactCounts(viewerUid, visibleSlice.map((profile) => profile.uid))
  const results: StudentSearchResult[] = await Promise.all(
    visibleSlice.map(async (profile) => ({
      uid: profile.uid,
      username: profile.username,
      displayName: profile.displayName,
      school: profile.school,
      yearClass: profile.yearClass,
      profilePicture: profile.profilePicture,
      interests: profile.interests,
      mutualContacts: mutualContactCounts.get(profile.uid) ?? 0,
    })),
  )

  const hasMore = filteredProfiles.length > input.pageSize || snapshot.docs.length >= input.pageSize * 3
  const nextCursor = visibleSlice.length ? visibleSlice[visibleSlice.length - 1].uid : null

  return {
    results,
    hasMore,
    nextCursor,
  }
}
