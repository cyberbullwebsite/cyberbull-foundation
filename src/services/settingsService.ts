import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore'
import { auth, db } from '@/config/firebase'
import { asDate } from '@/lib/firebaseDate'
import { getBlockedUsers, unblockUser } from '@/services/messagingService'
import type { UserSettings } from '@/types/userSettings'

const settingsCollection = collection(db, 'userSettings')
const usersCollection = collection(db, 'users')
const mediaCollection = collection(db, 'media')

const defaultSettingsPayload = {
  privacy: {
    profileVisibility: 'school-only',
    discoverableByEmail: false,
    discoverableByName: true,
  },
  notifications: {
    email: true,
    push: true,
    inApp: true,
  },
  appearance: {
    theme: 'system',
    reducedMotion: false,
    highContrast: false,
  },
  accessibility: {
    fontScale: 1,
    keyboardMode: false,
    screenReaderHints: true,
  },
  storage: {
    mediaAutoDeleteDays: 0,
  },
  connectedSchools: [] as string[],
  sessions: {
    lastSecurityReviewAt: null,
  },
} as const

function toUserSettings(uid: string, payload: Record<string, unknown> | undefined): UserSettings {
  const privacy = payload?.privacy && typeof payload.privacy === 'object' ? (payload.privacy as Record<string, unknown>) : null
  const notifications = payload?.notifications && typeof payload.notifications === 'object' ? (payload.notifications as Record<string, unknown>) : null
  const appearance = payload?.appearance && typeof payload.appearance === 'object' ? (payload.appearance as Record<string, unknown>) : null
  const accessibility = payload?.accessibility && typeof payload.accessibility === 'object' ? (payload.accessibility as Record<string, unknown>) : null
  const storage = payload?.storage && typeof payload.storage === 'object' ? (payload.storage as Record<string, unknown>) : null

  const profileVisibility = privacy?.profileVisibility
  const visibility: UserSettings['privacy']['profileVisibility'] =
    profileVisibility === 'everyone' || profileVisibility === 'school-only' || profileVisibility === 'contacts-only'
      ? profileVisibility
      : defaultSettingsPayload.privacy.profileVisibility

  const themeRaw = appearance?.theme
  const theme: UserSettings['appearance']['theme'] =
    themeRaw === 'light' || themeRaw === 'dark' || themeRaw === 'system'
      ? themeRaw
      : defaultSettingsPayload.appearance.theme

  return {
    uid,
    privacy: {
      profileVisibility: visibility,
      discoverableByEmail: privacy ? Boolean(privacy.discoverableByEmail) : defaultSettingsPayload.privacy.discoverableByEmail,
      discoverableByName: privacy ? Boolean(privacy.discoverableByName) : defaultSettingsPayload.privacy.discoverableByName,
    },
    notifications: {
      email: notifications ? Boolean(notifications.email) : defaultSettingsPayload.notifications.email,
      push: notifications ? Boolean(notifications.push) : defaultSettingsPayload.notifications.push,
      inApp: notifications ? Boolean(notifications.inApp) : defaultSettingsPayload.notifications.inApp,
    },
    appearance: {
      theme,
      reducedMotion: appearance ? Boolean(appearance.reducedMotion) : defaultSettingsPayload.appearance.reducedMotion,
      highContrast: appearance ? Boolean(appearance.highContrast) : defaultSettingsPayload.appearance.highContrast,
    },
    accessibility: {
      fontScale: accessibility && typeof accessibility.fontScale === 'number'
        ? Number(accessibility.fontScale)
        : defaultSettingsPayload.accessibility.fontScale,
      keyboardMode: accessibility ? Boolean(accessibility.keyboardMode) : defaultSettingsPayload.accessibility.keyboardMode,
      screenReaderHints: accessibility ? Boolean(accessibility.screenReaderHints) : defaultSettingsPayload.accessibility.screenReaderHints,
    },
    storage: {
      mediaAutoDeleteDays: storage && typeof storage.mediaAutoDeleteDays === 'number'
        ? Number(storage.mediaAutoDeleteDays)
        : defaultSettingsPayload.storage.mediaAutoDeleteDays,
    },
    connectedSchools: Array.isArray(payload?.connectedSchools)
      ? payload.connectedSchools.filter((entry): entry is string => typeof entry === 'string')
      : [],
    sessions: {
      lastSecurityReviewAt: payload?.sessions && typeof payload.sessions === 'object' ? asDate((payload.sessions as { lastSecurityReviewAt?: unknown }).lastSecurityReviewAt) : null,
    },
    updatedAt: asDate(payload?.updatedAt),
  }
}

export async function ensureUserSettings(uid: string) {
  const ref = doc(settingsCollection, uid)
  const snapshot = await getDoc(ref)
  if (snapshot.exists()) return

  await setDoc(ref, {
    ...defaultSettingsPayload,
    uid,
    updatedAt: serverTimestamp(),
  })
}

export async function getUserSettings(uid: string) {
  await ensureUserSettings(uid)
  const snapshot = await getDoc(doc(settingsCollection, uid))
  return toUserSettings(uid, snapshot.data() as Record<string, unknown> | undefined)
}

export function subscribeUserSettings(uid: string, onData: (settings: UserSettings) => void): Unsubscribe {
  void ensureUserSettings(uid)
  return onSnapshot(doc(settingsCollection, uid), (snapshot) => {
    onData(toUserSettings(uid, snapshot.data() as Record<string, unknown> | undefined))
  })
}

export async function updateUserSettings(uid: string, updates: Partial<Omit<UserSettings, 'uid' | 'updatedAt'>>) {
  await updateDoc(doc(settingsCollection, uid), {
    ...updates,
    updatedAt: serverTimestamp(),
  })
}

export async function getStorageUsageEstimateMb(uid: string) {
  const mediaSnapshot = await getDocs(query(mediaCollection, where('ownerUid', '==', uid)))
  const bytes = mediaSnapshot.docs.reduce((sum, entry) => {
    const size = entry.data().size
    return sum + (typeof size === 'number' ? size : 0)
  }, 0)
  return Math.round((bytes / (1024 * 1024)) * 100) / 100
}

export async function getConnectedSchools(uid: string) {
  const userSnapshot = await getDoc(doc(usersCollection, uid))
  const userData = userSnapshot.data() as { school?: string } | undefined
  const primary = userData?.school ? [userData.school] : []

  const settings = await getUserSettings(uid)
  return Array.from(new Set([...primary, ...settings.connectedSchools]))
}

export async function addConnectedSchool(uid: string, school: string) {
  const normalized = school.trim()
  if (!normalized) return
  const settings = await getUserSettings(uid)
  const next = Array.from(new Set([...settings.connectedSchools, normalized]))
  await updateUserSettings(uid, { connectedSchools: next })
}

export async function removeConnectedSchool(uid: string, school: string) {
  const settings = await getUserSettings(uid)
  const next = settings.connectedSchools.filter((entry) => entry !== school)
  await updateUserSettings(uid, { connectedSchools: next })
}

export async function getBlockedUsersForSettings(uid: string) {
  return getBlockedUsers(uid)
}

export async function unblockUserFromSettings(uid: string) {
  await unblockUser(uid)
}

export async function markSecurityReview(uid: string) {
  await updateUserSettings(uid, {
    sessions: {
      lastSecurityReviewAt: new Date(),
    },
  })
}
