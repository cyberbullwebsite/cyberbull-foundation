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
import { asDate } from '@/lib/firebaseDate'
import { createNotification } from '@/services/notificationService'
import { updateUserProfile } from '@/services/userService'
import type { School, SchoolRegistrationRequest, SchoolStatus } from '@/types/school'

const schoolRequestsCollection = collection(db, 'schoolRequests')
const schoolsCollection = collection(db, 'schools')

function toSchoolRequest(id: string, data: Record<string, unknown> | undefined): SchoolRegistrationRequest | null {
  if (!data) return null
  return {
    id,
    schoolName: typeof data.schoolName === 'string' ? data.schoolName : '',
    city: typeof data.city === 'string' ? data.city : '',
    country: typeof data.country === 'string' ? data.country : '',
    website: typeof data.website === 'string' ? data.website : '',
    schoolEmailDomain: typeof data.schoolEmailDomain === 'string' ? data.schoolEmailDomain : '',
    requesterEmail: typeof data.requesterEmail === 'string' ? data.requesterEmail : '',
    requesterUid: typeof data.requesterUid === 'string' ? data.requesterUid : '',
    message: typeof data.message === 'string' ? data.message : '',
    status: typeof data.status === 'string' ? (data.status as SchoolStatus) : 'pending',
    submittedAt: asDate(data.submittedAt),
    reviewedAt: asDate(data.reviewedAt),
    reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : '',
    ownerNotes: typeof data.ownerNotes === 'string' ? data.ownerNotes : '',
  }
}

function toSchool(id: string, data: Record<string, unknown> | undefined): School | null {
  if (!data) return null
  const colorsData = typeof data.colors === 'object' && data.colors !== null ? (data.colors as Record<string, unknown>) : undefined

  return {
    id,
    name: typeof data.name === 'string' ? data.name : '',
    slug: typeof data.slug === 'string' ? data.slug : '',
    city: typeof data.city === 'string' ? data.city : '',
    country: typeof data.country === 'string' ? data.country : '',
    website: typeof data.website === 'string' ? data.website : '',
    schoolEmailDomain: typeof data.schoolEmailDomain === 'string' ? data.schoolEmailDomain : '',
    description: typeof data.description === 'string' ? data.description : '',
    colors: {
      primary: typeof colorsData?.primary === 'string' ? colorsData.primary : '#1674ea',
      secondary: typeof colorsData?.secondary === 'string' ? colorsData.secondary : '#2fa943',
    },
    logo: typeof data.logo === 'string' ? data.logo : '',
    banner: typeof data.banner === 'string' ? data.banner : '',
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    createdAt: asDate(data.createdAt),
    updatedAt: asDate(data.updatedAt),
    memberCount: typeof data.memberCount === 'number' ? data.memberCount : 0,
    communityCount: typeof data.communityCount === 'number' ? data.communityCount : 0,
    visibility: typeof data.visibility === 'string' ? (data.visibility as School['visibility']) : 'public',
    isActive: typeof data.isActive === 'boolean' ? data.isActive : true,
    ownerNotes: typeof data.ownerNotes === 'string' ? data.ownerNotes : '',
  }
}

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function subscribeSchoolRequests(onData: (requests: SchoolRegistrationRequest[]) => void): Unsubscribe {
  const q = query(schoolRequestsCollection, orderBy('submittedAt', 'desc'), limit(100))
  return onSnapshot(q, (snapshot) => {
    const requests = snapshot.docs
      .map((docSnapshot) => toSchoolRequest(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is SchoolRegistrationRequest => value !== null)
    onData(requests)
  })
}

export function subscribeSchools(onData: (schools: School[]) => void): Unsubscribe {
  const q = query(schoolsCollection, orderBy('createdAt', 'desc'), limit(200))
  return onSnapshot(q, (snapshot) => {
    const schools = snapshot.docs
      .map((docSnapshot) => toSchool(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is School => value !== null)
    onData(schools)
  })
}

export async function submitSchoolRequest(input: Omit<SchoolRegistrationRequest, 'id' | 'status' | 'submittedAt' | 'reviewedAt' | 'reviewedBy' | 'ownerNotes'>) {
  const payload = {
    ...input,
    status: 'pending' as const,
    submittedAt: serverTimestamp(),
    reviewedAt: null,
    reviewedBy: '',
    ownerNotes: '',
  }

  const ref = await addDoc(schoolRequestsCollection, payload)
  return ref.id
}

export async function getSchoolRequests() {
  const q = query(schoolRequestsCollection, orderBy('submittedAt', 'desc'), limit(100))
  const snapshot = await getDocs(q)
  return snapshot.docs.map((docSnapshot) => toSchoolRequest(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined)).filter((value): value is SchoolRegistrationRequest => value !== null)
}

export async function getSchoolRequestById(id: string) {
  const snapshot = await getDoc(doc(schoolRequestsCollection, id))
  return toSchoolRequest(snapshot.id, snapshot.data() as Record<string, unknown> | undefined)
}

export async function updateSchoolRequestStatus(id: string, status: SchoolStatus, ownerNotes: string, reviewedBy?: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to review a school request.')

  await updateDoc(doc(schoolRequestsCollection, id), {
    status,
    ownerNotes,
    reviewedBy: reviewedBy ?? user.uid,
    reviewedAt: serverTimestamp(),
  })
}

export async function approveSchoolRequest(id: string, ownerNotes: string, reviewedBy?: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to approve a school request.')

  const request = await getSchoolRequestById(id)
  if (!request) throw new Error('School request not found.')

  const schoolSlug = slugify(request.schoolName)
  const schoolRef = await addDoc(schoolsCollection, {
    name: request.schoolName,
    slug: schoolSlug,
    city: request.city,
    country: request.country,
    website: request.website,
    schoolEmailDomain: request.schoolEmailDomain,
    description: `A school community for ${request.schoolName}.`,
    colors: {
      primary: '#1674ea',
      secondary: '#2fa943',
    },
    logo: '',
    banner: '',
    ownerId: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    memberCount: 1,
    communityCount: 0,
    visibility: 'school-only' as const,
    isActive: true,
    ownerNotes,
  })

  const schoolCommunityRef = await addDoc(collection(db, 'communities'), {
    name: request.schoolName,
    slug: `${schoolSlug}-community`,
    description: `The official community for ${request.schoolName}.`,
    rules: ['Be respectful', 'Keep the campus focused on students and school life'],
    category: 'social' as const,
    visibility: 'school-only' as const,
    school: request.schoolName,
    bannerImage: '',
    avatarImage: '',
    icon: '🏫',
    ownerId: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    memberCount: 1,
    isFeatured: true,
    tags: [request.schoolName.toLowerCase(), 'official'],
  })

  await setDoc(doc(db, 'communityMembers', `${schoolCommunityRef.id}:${user.uid}`), {
    communityId: schoolCommunityRef.id,
    uid: user.uid,
    role: 'owner',
    joinedAt: serverTimestamp(),
  })

  await updateUserProfile(request.requesterUid, {
    school: request.schoolName,
    schoolVerified: true,
  })

  await updateSchoolRequestStatus(id, 'approved', ownerNotes, reviewedBy)

  await createNotification({
    recipientId: request.requesterUid,
    type: 'school-request-approved',
    category: 'school',
    title: 'School request approved',
    body: `${request.schoolName} has been approved for CyberBull.`,
    relatedId: id,
    relatedType: 'school',
    targetPath: '/dashboard',
  })

  return schoolRef.id
}

export async function rejectSchoolRequest(id: string, ownerNotes: string, reviewedBy?: string) {
  const request = await getSchoolRequestById(id)
  await updateSchoolRequestStatus(id, 'rejected', ownerNotes, reviewedBy)

  if (request) {
    await createNotification({
      recipientId: request.requesterUid,
      type: 'school-request-rejected',
      category: 'school',
      title: 'School request rejected',
      body: `${request.schoolName} could not be approved at this time.`,
      relatedId: id,
      relatedType: 'school',
      targetPath: '/school-registration',
    })
  }
}

export async function getSchools() {
  const q = query(schoolsCollection, orderBy('createdAt', 'desc'), limit(100))
  const snapshot = await getDocs(q)
  return snapshot.docs.map((docSnapshot) => toSchool(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined)).filter((value): value is School => value !== null)
}

export async function getSchoolBySlug(slug: string) {
  const q = query(schoolsCollection, where('slug', '==', slug), limit(1))
  const snapshot = await getDocs(q)
  if (snapshot.empty) return null
  const docSnapshot = snapshot.docs[0]
  return toSchool(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined)
}

export async function getSchoolById(id: string) {
  const snapshot = await getDoc(doc(schoolsCollection, id))
  return toSchool(snapshot.id, snapshot.data() as Record<string, unknown> | undefined)
}

export async function updateSchool(id: string, updates: Partial<School>) {
  await updateDoc(doc(schoolsCollection, id), updates)
}

export async function deleteSchool(id: string) {
  await deleteDoc(doc(schoolsCollection, id))
}
