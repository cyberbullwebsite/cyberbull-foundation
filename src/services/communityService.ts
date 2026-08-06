import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore'
import { auth, db } from '@/config/firebase'
import type { Community, CommunityBan, CommunityFilters, CommunityJoinRequest, CommunityMember, CommunityMembership, CommunityRole, CommunityVisibility } from '@/types/community'
import { asDate } from '@/lib/firebaseDate'
import { createNotification } from '@/services/notificationService'

const communitiesCollection = collection(db, 'communities')
const membershipsCollection = collection(db, 'communityMembers')
const joinRequestsCollection = collection(db, 'communityJoinRequests')
const bansCollection = collection(db, 'communityBans')

function toCommunity(id: string, data: Record<string, unknown> | undefined): Community | null {
  if (!data) return null

  return {
    id,
    name: typeof data.name === 'string' ? data.name : '',
    slug: typeof data.slug === 'string' ? data.slug : '',
    description: typeof data.description === 'string' ? data.description : '',
    rules: Array.isArray(data.rules) ? data.rules.filter((rule): rule is string => typeof rule === 'string') : [],
    category: typeof data.category === 'string' ? (data.category as Community['category']) : 'misc',
    visibility: typeof data.visibility === 'string' ? (data.visibility as CommunityVisibility) : 'public',
    school: typeof data.school === 'string' ? data.school : '',
    bannerImage: typeof data.bannerImage === 'string' ? data.bannerImage : '',
    avatarImage: typeof data.avatarImage === 'string' ? data.avatarImage : '',
    icon: typeof data.icon === 'string' ? data.icon : '🏫',
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    createdAt: asDate(data.createdAt),
    updatedAt: asDate(data.updatedAt),
    memberCount: typeof data.memberCount === 'number' ? data.memberCount : 0,
    isFeatured: typeof data.isFeatured === 'boolean' ? data.isFeatured : false,
    tags: Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === 'string') : [],
  }
}

function toMembership(data: Record<string, unknown> | undefined): CommunityMembership | null {
  if (!data) return null

  return {
    communityId: typeof data.communityId === 'string' ? data.communityId : '',
    role: typeof data.role === 'string' ? (data.role as CommunityRole) : 'member',
    joinedAt: asDate(data.joinedAt),
  }
}

function toJoinRequest(id: string, data: Record<string, unknown> | undefined): CommunityJoinRequest | null {
  if (!data) return null

  return {
    id,
    communityId: typeof data.communityId === 'string' ? data.communityId : '',
    uid: typeof data.uid === 'string' ? data.uid : '',
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    message: typeof data.message === 'string' ? data.message : '',
    status: typeof data.status === 'string' ? (data.status as CommunityJoinRequest['status']) : 'pending',
    createdAt: asDate(data.createdAt),
    reviewedAt: asDate(data.reviewedAt),
    reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : '',
  }
}

function toBan(id: string, data: Record<string, unknown> | undefined): CommunityBan | null {
  if (!data) return null

  return {
    id,
    communityId: typeof data.communityId === 'string' ? data.communityId : '',
    uid: typeof data.uid === 'string' ? data.uid : '',
    reason: typeof data.reason === 'string' ? data.reason : '',
    createdAt: asDate(data.createdAt),
    bannedBy: typeof data.bannedBy === 'string' ? data.bannedBy : '',
  }
}

export function subscribeCommunityById(id: string, onData: (community: Community | null) => void): Unsubscribe {
  return onSnapshot(doc(communitiesCollection, id), (snapshot) => {
    onData(toCommunity(snapshot.id, snapshot.data() as Record<string, unknown> | undefined))
  })
}

export function subscribeCommunities(filters: CommunityFilters, onData: (communities: Community[]) => void): Unsubscribe {
  const constraints = [] as Array<ReturnType<typeof where> | ReturnType<typeof orderBy> | ReturnType<typeof limit>>
  if (filters.school) constraints.push(where('school', '==', filters.school))
  if (filters.category && filters.category !== 'all') constraints.push(where('category', '==', filters.category))
  if (filters.visibility && filters.visibility !== 'all') constraints.push(where('visibility', '==', filters.visibility))
  constraints.push(orderBy('createdAt', 'desc'))
  constraints.push(limit(100))

  return onSnapshot(query(communitiesCollection, ...constraints), (snapshot) => {
    const communities = snapshot.docs
      .map((docSnapshot) => toCommunity(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is Community => value !== null)
    onData(communities)
  })
}

export function subscribeCommunityMembers(communityId: string, onData: (members: CommunityMember[]) => void): Unsubscribe {
  const q = query(membershipsCollection, where('communityId', '==', communityId), orderBy('joinedAt', 'asc'), limit(200))
  return onSnapshot(q, (snapshot) => {
    const members = snapshot.docs.map((docSnapshot) => ({
      uid: docSnapshot.id.split(':').pop() ?? '',
      role: (docSnapshot.data().role as CommunityRole) ?? 'member',
      joinedAt: asDate(docSnapshot.data().joinedAt),
    })) as CommunityMember[]
    onData(members)
  })
}

export function subscribeCommunityJoinRequests(communityId: string, onData: (requests: CommunityJoinRequest[]) => void): Unsubscribe {
  const q = query(joinRequestsCollection, where('communityId', '==', communityId), where('status', '==', 'pending'), orderBy('createdAt', 'desc'), limit(100))
  return onSnapshot(q, (snapshot) => {
    const requests = snapshot.docs
      .map((docSnapshot) => toJoinRequest(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is CommunityJoinRequest => value !== null)
    onData(requests)
  })
}

export async function createCommunity(input: Omit<Community, 'id' | 'createdAt' | 'updatedAt' | 'memberCount'>) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to create a community.')

  const communityRef = await addDoc(communitiesCollection, {
    ...input,
    ownerId: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    memberCount: 1,
  })

  await setDoc(doc(db, 'communityMembers', `${communityRef.id}:${user.uid}`), {
    communityId: communityRef.id,
    uid: user.uid,
    role: 'owner',
    joinedAt: serverTimestamp(),
  })

  return communityRef.id
}

export async function getCommunityById(id: string) {
  const snapshot = await getDoc(doc(communitiesCollection, id))
  return toCommunity(snapshot.id, snapshot.data() as Record<string, unknown> | undefined)
}

export async function getCommunities(filters: CommunityFilters = {}) {
  const constraints = [] as Array<ReturnType<typeof where> | ReturnType<typeof orderBy> | ReturnType<typeof limit>>
  if (filters.school) constraints.push(where('school', '==', filters.school))
  if (filters.category && filters.category !== 'all') constraints.push(where('category', '==', filters.category))
  if (filters.visibility && filters.visibility !== 'all') constraints.push(where('visibility', '==', filters.visibility))
  constraints.push(orderBy('createdAt', 'desc'))
  constraints.push(limit(50))

  const snapshot = await getDocs(query(communitiesCollection, ...constraints))
  return snapshot.docs.map((docSnapshot) => toCommunity(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined)).filter((value): value is Community => value !== null)
}

export async function searchCommunities(searchTerm: string, school?: string) {
  const normalized = searchTerm.trim().toLowerCase()
  if (!normalized) {
    return getCommunities({ school })
  }

  const q = query(
    communitiesCollection,
    where('school', '==', school ?? ''),
    orderBy('name'),
    limit(40),
  )
  const snapshot = await getDocs(q)
  return snapshot.docs
    .map((docSnapshot) => toCommunity(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
    .filter((value): value is Community => value !== null)
    .filter((community) => community.name.toLowerCase().includes(normalized) || community.description.toLowerCase().includes(normalized) || community.tags.some((tag) => tag.toLowerCase().includes(normalized)))
}

export async function joinCommunity(communityId: string, role: CommunityRole = 'member') {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to join a community.')

  const existingMembership = await getDoc(doc(membershipsCollection, `${communityId}:${user.uid}`))
  if (existingMembership.exists()) return

  const communityRef = doc(communitiesCollection, communityId)
  const communitySnapshot = await getDoc(communityRef)
  if (!communitySnapshot.exists()) throw new Error('Community not found.')

  const banSnapshot = await getDoc(doc(bansCollection, `${communityId}:${user.uid}`))
  if (banSnapshot.exists()) throw new Error('You are banned from this community.')

  await addDoc(joinRequestsCollection, {
    communityId,
    uid: user.uid,
    displayName: user.displayName ?? 'Student',
    message: '',
    status: 'pending',
    createdAt: serverTimestamp(),
    reviewedAt: null,
    reviewedBy: '',
  })

  const community = communitySnapshot.data() as Record<string, unknown>
  const memberCount = typeof community.memberCount === 'number' ? community.memberCount : 0
  await updateDoc(communityRef, { memberCount: Math.max(memberCount, 0) })
}

export async function leaveCommunity(communityId: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to leave a community.')

  const membershipRef = doc(membershipsCollection, `${communityId}:${user.uid}`)
  const membershipSnapshot = await getDoc(membershipRef)
  if (!membershipSnapshot.exists()) return

  const membership = membershipSnapshot.data() as Record<string, unknown>
  if (typeof membership.role === 'string' && membership.role === 'owner') {
    throw new Error('The owner cannot leave the community.')
  }

  await deleteDoc(membershipRef)

  const communityRef = doc(communitiesCollection, communityId)
  const currentCommunity = await getDoc(communityRef)
  if (currentCommunity.exists()) {
    const existing = currentCommunity.data() as Record<string, unknown>
    const memberCount = typeof existing.memberCount === 'number' ? existing.memberCount : 0
    await updateDoc(communityRef, { memberCount: Math.max(0, memberCount - 1) })
  }
}

export async function getCommunityMembership(communityId: string) {
  const user = auth.currentUser
  if (!user) return null

  const snapshot = await getDoc(doc(membershipsCollection, `${communityId}:${user.uid}`))
  return toMembership(snapshot.data() as Record<string, unknown> | undefined)
}

export async function getCommunityMembers(communityId: string) {
  const q = query(membershipsCollection, where('communityId', '==', communityId), orderBy('joinedAt', 'asc'), limit(50))
  const snapshot = await getDocs(q)
  return snapshot.docs.map((docSnapshot) => ({
    uid: docSnapshot.id.split(':').pop() ?? '',
    role: (docSnapshot.data().role as CommunityRole) ?? 'member',
    joinedAt: asDate(docSnapshot.data().joinedAt),
  })) as CommunityMember[]
}

export async function getCommunityJoinRequests(communityId: string) {
  const q = query(joinRequestsCollection, where('communityId', '==', communityId), where('status', '==', 'pending'), orderBy('createdAt', 'desc'), limit(50))
  const snapshot = await getDocs(q)
  return snapshot.docs.map((docSnapshot) => toJoinRequest(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined)).filter((value): value is CommunityJoinRequest => value !== null)
}

export async function reviewJoinRequest(communityId: string, requestId: string, decision: 'approved' | 'rejected') {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to review joins.')

  const requestRef = doc(joinRequestsCollection, requestId)
  const requestSnapshot = await getDoc(requestRef)
  if (!requestSnapshot.exists()) throw new Error('Join request not found.')

  const request = requestSnapshot.data() as Record<string, unknown>
  if (request.communityId !== communityId) throw new Error('This request does not belong to this community.')

  if (decision === 'approved') {
    const membershipRef = doc(membershipsCollection, `${communityId}:${request.uid}`)
    await setDoc(membershipRef, {
      communityId,
      uid: request.uid,
      role: 'member',
      joinedAt: serverTimestamp(),
    })
  }

  await updateDoc(requestRef, {
    status: decision,
    reviewedAt: serverTimestamp(),
    reviewedBy: user.uid,
  })

  await createNotification({
    recipientId: String(request.uid),
    type: decision === 'approved' ? 'community-join-approved' : 'community-join-rejected',
    category: 'communities',
    title: decision === 'approved' ? 'Community join approved' : 'Community join rejected',
    body: decision === 'approved' ? 'Your request to join this community was approved.' : 'Your request to join this community was rejected.',
    relatedId: communityId,
    relatedType: 'community',
    targetPath: `/communities/${communityId}`,
  })
}

export async function banMember(communityId: string, uid: string, reason: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to ban a member.')

  const banRef = doc(bansCollection, `${communityId}:${uid}`)
  await setDoc(banRef, {
    communityId,
    uid,
    reason,
    createdAt: serverTimestamp(),
    bannedBy: user.uid,
  })

  await removeMember(communityId, uid, { notifyRemoval: true })
}

export async function unbanMember(communityId: string, uid: string) {
  await deleteDoc(doc(bansCollection, `${communityId}:${uid}`))
}

export async function removeMember(communityId: string, uid: string, options?: { notifyRemoval?: boolean }) {
  const actorUid = auth.currentUser?.uid ?? ''
  const membershipRef = doc(membershipsCollection, `${communityId}:${uid}`)
  const membershipSnapshot = await getDoc(membershipRef)
  if (!membershipSnapshot.exists()) return

  await deleteDoc(membershipRef)

  const communityRef = doc(communitiesCollection, communityId)
  const currentCommunity = await getDoc(communityRef)
  if (currentCommunity.exists()) {
    const existing = currentCommunity.data() as Record<string, unknown>
    const memberCount = typeof existing.memberCount === 'number' ? existing.memberCount : 0
    await updateDoc(communityRef, { memberCount: Math.max(0, memberCount - 1) })

    if (options?.notifyRemoval && actorUid && actorUid !== uid) {
      await createNotification({
        recipientId: uid,
        type: 'community-removed',
        category: 'communities',
        title: 'Removed from community',
        body: 'You were removed from a community.',
        relatedId: communityId,
        relatedType: 'community',
        targetPath: '/communities',
      })
    }
  }
}

export async function notifyCommunityInvite(communityId: string, inviteeUid: string) {
  await createNotification({
    recipientId: inviteeUid,
    type: 'community-invite',
    category: 'communities',
    title: 'Community invitation',
    body: 'You were invited to join a community.',
    relatedId: communityId,
    relatedType: 'community',
    targetPath: `/communities/${communityId}`,
  })
}

export async function notifyCommunityAnnouncement(communityId: string, recipientIds: string[], title: string, body: string) {
  await Promise.all(
    recipientIds.map((recipientId) =>
      createNotification({
        recipientId,
        type: 'community-announcement',
        category: 'communities',
        title,
        body,
        relatedId: communityId,
        relatedType: 'community',
        targetPath: `/communities/${communityId}`,
      }),
    ),
  )
}

export async function updateCommunity(id: string, updates: Partial<Community>) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to update a community.')

  await updateDoc(doc(communitiesCollection, id), {
    ...updates,
    updatedAt: serverTimestamp(),
  })
}

export async function updateMemberRole(communityId: string, uid: string, role: CommunityRole) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to update a member role.')

  const membershipRef = doc(membershipsCollection, `${communityId}:${uid}`)
  await updateDoc(membershipRef, { role })
}

export async function getCommunityBans(communityId: string) {
  const q = query(bansCollection, where('communityId', '==', communityId), orderBy('createdAt', 'desc'), limit(50))
  const snapshot = await getDocs(q)
  return snapshot.docs.map((docSnapshot) => toBan(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined)).filter((value): value is CommunityBan => value !== null)
}
