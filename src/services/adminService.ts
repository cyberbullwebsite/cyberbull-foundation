import { collection, doc, getCountFromServer, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, where, type QueryConstraint, type Unsubscribe } from 'firebase/firestore'
import { db } from '@/config/firebase'

const schoolsCollection = collection(db, 'schools')
const usersCollection = collection(db, 'users')
const communitiesCollection = collection(db, 'communities')
const reportsCollection = collection(db, 'reports')
const moderationLogsCollection = collection(db, 'moderationLogs')
const schoolRequestsCollection = collection(db, 'schoolRequests')

export interface PlatformStats {
  schools: number
  users: number
  communities: number
  openReports: number
  pendingSchoolRequests: number
  activeUsersApprox: number
  storageUsageEstimateMb: number
  suspendedSchools: number
  bannedUsers: number
}

type OwnerSearchSchool = { id: string; name?: string; domain?: string }
type OwnerSearchUser = { id: string; firstName?: string; lastName?: string; email?: string }
type OwnerSearchCommunity = { id: string; name?: string; school?: string }

async function countDocs(collectionRef: ReturnType<typeof collection>, constraints: QueryConstraint[] = []) {
  const snapshot = await getCountFromServer(query(collectionRef, ...constraints))
  return snapshot.data().count
}

export async function getPlatformStats(): Promise<PlatformStats> {
  const sevenDaysAgo = new Date(Date.now() - 1000 * 60 * 60 * 24 * 7)

  const [schools, users, communities, openReports, pendingRequests, suspendedSchools, bannedUsers, activeUsersApprox] = await Promise.all([
    countDocs(schoolsCollection),
    countDocs(usersCollection),
    countDocs(communitiesCollection),
    countDocs(reportsCollection, [where('status', '==', 'open')]),
    countDocs(schoolRequestsCollection, [where('status', '==', 'pending')]),
    countDocs(schoolsCollection, [where('isActive', '==', false)]),
    countDocs(usersCollection, [where('accountStatus', 'in', ['banned', 'suspended'])]),
    countDocs(usersCollection, [where('lastLogin', '>=', sevenDaysAgo)]),
  ])

  return {
    schools,
    users,
    communities,
    openReports,
    pendingSchoolRequests: pendingRequests,
    activeUsersApprox,
    storageUsageEstimateMb: communities * 2 + users * 0.2,
    suspendedSchools,
    bannedUsers,
  }
}

export function subscribePlatformStats(onData: (stats: PlatformStats) => void): Unsubscribe {
  const unsubscribers: Unsubscribe[] = []
  let reloading = false

  const reload = async () => {
    if (reloading) return
    reloading = true
    try {
      onData(await getPlatformStats())
    } finally {
      reloading = false
    }
  }

  unsubscribers.push(onSnapshot(query(schoolsCollection, limit(1)), () => void reload()))
  unsubscribers.push(onSnapshot(query(usersCollection, limit(1)), () => void reload()))
  unsubscribers.push(onSnapshot(query(communitiesCollection, limit(1)), () => void reload()))
  unsubscribers.push(onSnapshot(query(reportsCollection, limit(1)), () => void reload()))
  unsubscribers.push(onSnapshot(query(schoolRequestsCollection, limit(1)), () => void reload()))

  void reload()

  return () => {
    unsubscribers.forEach((unsubscribe) => unsubscribe())
  }
}

export async function getOwnerSearchResult(term: string) {
  const normalized = term.trim().toLowerCase()
  const [schools, users, communities] = await Promise.all([
    getDocs(query(schoolsCollection, orderBy('name', 'asc'), limit(200))),
    getDocs(query(usersCollection, orderBy('firstName', 'asc'), limit(400))),
    getDocs(query(communitiesCollection, orderBy('name', 'asc'), limit(300))),
  ])

  const schoolEntries: OwnerSearchSchool[] = schools.docs.map((entry) => {
    const data = entry.data() as Record<string, unknown>
    return {
      id: entry.id,
      name: typeof data.name === 'string' ? data.name : '',
      domain: typeof data.domain === 'string' ? data.domain : '',
    }
  })

  const userEntries: OwnerSearchUser[] = users.docs.map((entry) => {
    const data = entry.data() as Record<string, unknown>
    return {
      id: entry.id,
      firstName: typeof data.firstName === 'string' ? data.firstName : '',
      lastName: typeof data.lastName === 'string' ? data.lastName : '',
      email: typeof data.email === 'string' ? data.email : '',
    }
  })

  const communityEntries: OwnerSearchCommunity[] = communities.docs.map((entry) => {
    const data = entry.data() as Record<string, unknown>
    return {
      id: entry.id,
      name: typeof data.name === 'string' ? data.name : '',
      school: typeof data.school === 'string' ? data.school : '',
    }
  })

  return {
    schools: schoolEntries
      .filter((entry) => String(entry.name ?? '').toLowerCase().includes(normalized)),
    users: userEntries
      .filter((entry) => `${String(entry.firstName ?? '')} ${String(entry.lastName ?? '')}`.toLowerCase().includes(normalized) || String(entry.email ?? '').toLowerCase().includes(normalized)),
    communities: communityEntries
      .filter((entry) => String(entry.name ?? '').toLowerCase().includes(normalized) || String(entry.school ?? '').toLowerCase().includes(normalized)),
  }
}

export async function setMaintenanceMode(enabled: boolean) {
  await setDoc(doc(db, 'settings', 'platform'), {
    maintenanceMode: enabled,
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

export async function createPlatformAnnouncement(message: string) {
  await setDoc(doc(db, 'settings', 'announcements'), {
    latest: message,
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

export async function createImpersonationSession(ownerUid: string, targetUid: string) {
  await setDoc(doc(db, 'impersonationSessions', `${ownerUid}:${targetUid}`), {
    ownerUid,
    targetUid,
    createdAt: serverTimestamp(),
    active: true,
  }, { merge: true })
}

export function subscribeReportsQueue(onData: (count: number) => void): Unsubscribe {
  return onSnapshot(query(reportsCollection, where('status', '==', 'open'), limit(500)), (snapshot) => onData(snapshot.size))
}

export async function getModerationLogs(limitSize = 100) {
  const snapshot = await getDocs(query(moderationLogsCollection, orderBy('createdAt', 'desc'), limit(limitSize)))
  return snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }))
}
