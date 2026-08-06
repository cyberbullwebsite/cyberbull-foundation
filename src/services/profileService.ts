import {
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
import { deleteFromSupabaseStorage, uploadToSupabaseStorage } from '@/lib/supabase'
import type { AuthProfile } from '@/types/auth'
import type {
  ContactRequestPermission,
  IntroMessagePermission,
  ProfileRelationship,
  ProfileSettings,
  ProfileVisibility,
  PublicProfileView,
  UserInterest,
  UserProfile,
} from '@/types/profile'
import type { Community } from '@/types/community'

const usersCollection = collection(db, 'users')
const userProfilesCollection = collection(db, 'userProfiles')
const profileSettingsCollection = collection(db, 'profileSettings')
const userInterestsCollection = collection(db, 'userInterests')
const contactsCollection = collection(db, 'contacts')
const contactRequestsCollection = collection(db, 'contactRequests')
const blockedUsersCollection = collection(db, 'blockedUsers')
const communitiesCollection = collection(db, 'communities')
const communityMembersCollection = collection(db, 'communityMembers')

const defaultSettings: Omit<ProfileSettings, 'uid' | 'updatedAt'> = {
  profileVisibility: 'everyone',
  contactRequestPermission: 'everyone',
  introMessagePermission: 'everyone',
}

function toUserProfile(uid: string, data: Record<string, unknown> | undefined): UserProfile | null {
  if (!data) return null
  return {
    uid,
    username: typeof data.username === 'string' ? data.username : '',
    usernameLower: typeof data.usernameLower === 'string' ? data.usernameLower : '',
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    school: typeof data.school === 'string' ? data.school : '',
    yearClass: typeof data.yearClass === 'string' ? data.yearClass : '',
    bio: typeof data.bio === 'string' ? data.bio : '',
    profilePicture: typeof data.profilePicture === 'string' ? data.profilePicture : '',
    interests: Array.isArray(data.interests) ? data.interests.filter((entry): entry is string => typeof entry === 'string') : [],
    joinedAt: asDate(data.joinedAt),
    updatedAt: asDate(data.updatedAt),
  }
}

function toProfileSettings(uid: string, data: Record<string, unknown> | undefined): ProfileSettings {
  return {
    uid,
    profileVisibility: typeof data?.profileVisibility === 'string' ? (data.profileVisibility as ProfileVisibility) : 'everyone',
    contactRequestPermission: typeof data?.contactRequestPermission === 'string' ? (data.contactRequestPermission as ContactRequestPermission) : 'everyone',
    introMessagePermission: typeof data?.introMessagePermission === 'string' ? (data.introMessagePermission as IntroMessagePermission) : 'everyone',
    updatedAt: asDate(data?.updatedAt),
  }
}

function toUserInterest(id: string, data: Record<string, unknown> | undefined): UserInterest | null {
  if (!data) return null
  return {
    id,
    uid: typeof data.uid === 'string' ? data.uid : '',
    tag: typeof data.tag === 'string' ? data.tag : '',
    tagLower: typeof data.tagLower === 'string' ? data.tagLower : '',
    createdAt: asDate(data.createdAt),
  }
}

async function hasContact(userA: string, userB: string) {
  const [direct, reverse] = await Promise.all([
    getDoc(doc(contactsCollection, `${userA}:${userB}`)),
    getDoc(doc(contactsCollection, `${userB}:${userA}`)),
  ])
  return direct.exists() || reverse.exists()
}

async function getBlockedState(viewerUid: string, targetUid: string) {
  const [blockedByMe, hasBlockedMe] = await Promise.all([
    getDoc(doc(blockedUsersCollection, `${viewerUid}:${targetUid}`)),
    getDoc(doc(blockedUsersCollection, `${targetUid}:${viewerUid}`)),
  ])

  return {
    isBlockedByMe: blockedByMe.exists(),
    hasBlockedMe: hasBlockedMe.exists(),
  }
}

function normalizeInterests(tags: string[]) {
  return tags
    .map((tag) => tag.trim())
    .filter((tag) => Boolean(tag))
    .slice(0, 12)
}

export function subscribeUserProfile(uid: string, onData: (profile: UserProfile | null) => void): Unsubscribe {
  return onSnapshot(doc(userProfilesCollection, uid), (snapshot) => {
    onData(toUserProfile(uid, snapshot.data() as Record<string, unknown> | undefined))
  })
}

export function subscribeProfileSettings(uid: string, onData: (settings: ProfileSettings) => void): Unsubscribe {
  return onSnapshot(doc(profileSettingsCollection, uid), (snapshot) => {
    onData(toProfileSettings(uid, snapshot.data() as Record<string, unknown> | undefined))
  })
}

export async function ensureOwnProfileFromAuth(authProfile: AuthProfile) {
  const profileRef = doc(userProfilesCollection, authProfile.uid)
  const settingsRef = doc(profileSettingsCollection, authProfile.uid)
  const [profileSnapshot, settingsSnapshot] = await Promise.all([getDoc(profileRef), getDoc(settingsRef)])

  if (!profileSnapshot.exists()) {
    const usernameSource = `${authProfile.firstName}${authProfile.lastName}`.replace(/\s+/g, '').toLowerCase()
    const username = usernameSource || authProfile.email.split('@')[0].toLowerCase()
    await setDoc(profileRef, {
      username,
      usernameLower: username.toLowerCase(),
      displayName: `${authProfile.firstName} ${authProfile.lastName}`.trim(),
      school: authProfile.school,
      yearClass: '',
      bio: '',
      profilePicture: authProfile.profilePhoto,
      interests: [],
      joinedAt: authProfile.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  }

  if (!settingsSnapshot.exists()) {
    await setDoc(settingsRef, {
      ...defaultSettings,
      updatedAt: serverTimestamp(),
    })
  }
}

export async function getOwnProfile(uid: string) {
  const snapshot = await getDoc(doc(userProfilesCollection, uid))
  return toUserProfile(uid, snapshot.data() as Record<string, unknown> | undefined)
}

export async function updateOwnProfile(uid: string, updates: Partial<Omit<UserProfile, 'uid' | 'joinedAt' | 'updatedAt' | 'usernameLower'>>) {
  const profileRef = doc(userProfilesCollection, uid)
  const payload: Record<string, unknown> = { ...updates, updatedAt: serverTimestamp() }

  if (typeof updates.username === 'string') {
    payload.usernameLower = updates.username.toLowerCase().trim()
  }

  if (Array.isArray(updates.interests)) {
    const interests = normalizeInterests(updates.interests)
    payload.interests = interests
  }

  await setDoc(profileRef, payload, { merge: true })

  if (Array.isArray(updates.interests)) {
    const normalized = normalizeInterests(updates.interests)
    const existing = await getDocs(query(userInterestsCollection, where('uid', '==', uid), limit(50)))
    await Promise.all(existing.docs.map((entry) => deleteDoc(doc(userInterestsCollection, entry.id))))

    await Promise.all(
      normalized.map((tag) =>
        setDoc(doc(userInterestsCollection, `${uid}:${tag.toLowerCase()}`), {
          uid,
          tag,
          tagLower: tag.toLowerCase(),
          createdAt: serverTimestamp(),
        }),
      ),
    )
  }
}

export async function uploadProfilePicture(uid: string, file: File) {
  const profileSnapshot = await getDoc(doc(userProfilesCollection, uid))
  const existingProfile = profileSnapshot.data() as Record<string, unknown> | undefined
  const previousPicture = typeof existingProfile?.profilePicture === 'string' ? existingProfile.profilePicture : ''

  const storagePath = `media/profile-pictures/${uid}/${Date.now()}-${file.name}`
  const { publicUrl } = await uploadToSupabaseStorage(file, 'media', storagePath)

  await updateOwnProfile(uid, { profilePicture: publicUrl })

  if (previousPicture && previousPicture !== publicUrl) {
    try {
      const previousPath = previousPicture.replace(`${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/media/`, '')
      await deleteFromSupabaseStorage('media', previousPath)
    } catch {
      // ignore cleanup errors for prior avatars
    }
  }

  return publicUrl
}

export async function getProfileSettings(uid: string) {
  const snapshot = await getDoc(doc(profileSettingsCollection, uid))
  return toProfileSettings(uid, snapshot.data() as Record<string, unknown> | undefined)
}

export async function updateProfileSettings(uid: string, updates: Partial<Omit<ProfileSettings, 'uid' | 'updatedAt'>>) {
  await setDoc(
    doc(profileSettingsCollection, uid),
    {
      ...updates,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function getUserInterests(uid: string) {
  const snapshot = await getDocs(query(userInterestsCollection, where('uid', '==', uid), orderBy('tagLower', 'asc'), limit(30)))
  return snapshot.docs.map((entry) => toUserInterest(entry.id, entry.data() as Record<string, unknown> | undefined)).filter((entry): entry is UserInterest => entry !== null)
}

export async function getMutualContacts(viewerUid: string, targetUid: string, maxCount = 12) {
  const [viewerContacts, targetContacts] = await Promise.all([
    getDocs(query(contactsCollection, where('userId', '==', viewerUid), limit(200))),
    getDocs(query(contactsCollection, where('userId', '==', targetUid), limit(200))),
  ])

  const targetSet = new Set(targetContacts.docs.map((docSnapshot) => String(docSnapshot.data().contactId ?? '')))
  const mutualIds = viewerContacts.docs
    .map((docSnapshot) => String(docSnapshot.data().contactId ?? ''))
    .filter((contactId) => targetSet.has(contactId))
    .slice(0, maxCount)

  if (!mutualIds.length) return []

  const profileSnapshots = await Promise.all(mutualIds.map((uid) => getDoc(doc(userProfilesCollection, uid))))
  return profileSnapshots
    .map((snapshot) => toUserProfile(snapshot.id, snapshot.data() as Record<string, unknown> | undefined))
    .filter((profile): profile is UserProfile => profile !== null)
}

export async function getProfileCommunities(uid: string, maxCount = 12) {
  const membershipsSnapshot = await getDocs(query(communityMembersCollection, where('uid', '==', uid), limit(maxCount)))
  if (membershipsSnapshot.empty) return [] as Community[]

  const communityIds = membershipsSnapshot.docs.map((entry) => String(entry.data().communityId ?? '')).filter(Boolean)
  const communitySnapshots = await Promise.all(communityIds.map((communityId) => getDoc(doc(communitiesCollection, communityId))))

  return communitySnapshots
    .filter((snapshot) => snapshot.exists())
    .map((snapshot) => {
      const data = snapshot.data() as Record<string, unknown>
      return {
        id: snapshot.id,
        name: typeof data.name === 'string' ? data.name : '',
        slug: typeof data.slug === 'string' ? data.slug : '',
        description: typeof data.description === 'string' ? data.description : '',
        rules: Array.isArray(data.rules) ? data.rules.filter((rule): rule is string => typeof rule === 'string') : [],
        category: typeof data.category === 'string' ? data.category : 'misc',
        visibility: typeof data.visibility === 'string' ? data.visibility : 'public',
        school: typeof data.school === 'string' ? data.school : '',
        bannerImage: typeof data.bannerImage === 'string' ? data.bannerImage : '',
        avatarImage: typeof data.avatarImage === 'string' ? data.avatarImage : '',
        icon: typeof data.icon === 'string' ? data.icon : '🏫',
        ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
        createdAt: asDate(data.createdAt),
        updatedAt: asDate(data.updatedAt),
        memberCount: typeof data.memberCount === 'number' ? data.memberCount : 0,
        isFeatured: Boolean(data.isFeatured),
        tags: Array.isArray(data.tags) ? data.tags.filter((tag): tag is string => typeof tag === 'string') : [],
      }
    }) as Community[]
}

export async function getPublicProfileView(targetUid: string, viewerUid?: string): Promise<PublicProfileView | null> {
  const profileSnapshot = await getDoc(doc(userProfilesCollection, targetUid))
  const profile = toUserProfile(targetUid, profileSnapshot.data() as Record<string, unknown> | undefined)
  if (!profile) return null

  const settings = await getProfileSettings(targetUid)
  const activeViewerUid = viewerUid ?? auth.currentUser?.uid ?? ''
  const isSelf = Boolean(activeViewerUid) && activeViewerUid === targetUid

  let relationship: ProfileRelationship = {
    isSelf,
    isContact: false,
    incomingRequestPending: false,
    outgoingRequestPending: false,
    isBlockedByMe: false,
    hasBlockedMe: false,
    canSendContactRequest: false,
    canSendIntroMessage: false,
  }

  if (activeViewerUid && !isSelf) {
    const [contact, outgoingPending, incomingPending, blockedState] = await Promise.all([
      hasContact(activeViewerUid, targetUid),
      getDocs(query(contactRequestsCollection, where('fromUid', '==', activeViewerUid), where('toUid', '==', targetUid), where('status', '==', 'pending'), limit(1))),
      getDocs(query(contactRequestsCollection, where('fromUid', '==', targetUid), where('toUid', '==', activeViewerUid), where('status', '==', 'pending'), limit(1))),
      getBlockedState(activeViewerUid, targetUid),
    ])

    relationship = {
      ...relationship,
      isContact: contact,
      outgoingRequestPending: !outgoingPending.empty,
      incomingRequestPending: !incomingPending.empty,
      isBlockedByMe: blockedState.isBlockedByMe,
      hasBlockedMe: blockedState.hasBlockedMe,
      canSendContactRequest: false,
      canSendIntroMessage: false,
    }

    const viewerProfileSnapshot = await getDoc(doc(userProfilesCollection, activeViewerUid))
    const viewerProfile = toUserProfile(activeViewerUid, viewerProfileSnapshot.data() as Record<string, unknown> | undefined)
    const sameSchool = Boolean(viewerProfile?.school && profile.school && viewerProfile.school === profile.school)

    relationship.canSendContactRequest =
      !relationship.isBlockedByMe &&
      !relationship.hasBlockedMe &&
      !relationship.isContact &&
      !relationship.outgoingRequestPending &&
      !relationship.incomingRequestPending &&
      (settings.contactRequestPermission === 'everyone' ||
        (settings.contactRequestPermission === 'same-school' && sameSchool))

    relationship.canSendIntroMessage =
      !relationship.isBlockedByMe &&
      !relationship.hasBlockedMe &&
      !relationship.isContact &&
      (settings.introMessagePermission === 'everyone' ||
        (settings.introMessagePermission === 'same-school' && sameSchool))
  }

  let canView = true
  if (!isSelf && activeViewerUid) {
    if (relationship.isBlockedByMe || relationship.hasBlockedMe) {
      canView = false
    } else if (settings.profileVisibility === 'contacts-only') {
      canView = relationship.isContact
    } else if (settings.profileVisibility === 'school-only') {
      const viewerProfileSnapshot = await getDoc(doc(userProfilesCollection, activeViewerUid))
      const viewerProfile = toUserProfile(activeViewerUid, viewerProfileSnapshot.data() as Record<string, unknown> | undefined)
      canView = Boolean(viewerProfile?.school && viewerProfile.school === profile.school)
    }
  }

  return {
    profile,
    settings,
    relationship,
    canView,
  }
}

export async function getProfileForMention(uid: string) {
  const profileSnapshot = await getDoc(doc(userProfilesCollection, uid))
  const profile = toUserProfile(uid, profileSnapshot.data() as Record<string, unknown> | undefined)
  if (profile) return profile

  const userSnapshot = await getDoc(doc(usersCollection, uid))
  const fallback = userSnapshot.data() as Record<string, unknown> | undefined
  if (!fallback) return null

  return {
    uid,
    username: '',
    usernameLower: '',
    displayName: `${String(fallback.firstName ?? '')} ${String(fallback.lastName ?? '')}`.trim() || String(fallback.email ?? 'Student'),
    school: String(fallback.school ?? ''),
    yearClass: '',
    bio: '',
    profilePicture: String(fallback.profilePhoto ?? ''),
    interests: [],
    joinedAt: asDate(fallback.createdAt),
    updatedAt: asDate(fallback.lastLogin),
  } as UserProfile
}
