import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore'
import { auth, db } from '@/config/firebase'
import { asDate } from '@/lib/firebaseDate'
import type {
  CreateNotificationInput,
  NotificationCategory,
  NotificationItem,
  NotificationPage,
  NotificationSettings,
} from '@/types/notification'

const notificationsCollection = collection(db, 'notifications')
const notificationSettingsCollection = collection(db, 'notificationSettings')

const defaultSettings: Omit<NotificationSettings, 'uid' | 'updatedAt'> = {
  communities: true,
  cyberfeed: true,
  contacts: true,
  messages: true,
  school: true,
  profiles: false,
}

function toNotification(id: string, data: Record<string, unknown> | undefined): NotificationItem | null {
  if (!data) return null
  return {
    id,
    recipientId: typeof data.recipientId === 'string' ? data.recipientId : '',
    actorId: typeof data.actorId === 'string' ? data.actorId : '',
    type: typeof data.type === 'string' ? (data.type as NotificationItem['type']) : 'message-private-received',
    category: typeof data.category === 'string' ? (data.category as NotificationCategory) : 'messages',
    title: typeof data.title === 'string' ? data.title : '',
    body: typeof data.body === 'string' ? data.body : '',
    relatedId: typeof data.relatedId === 'string' ? data.relatedId : '',
    relatedType: typeof data.relatedType === 'string' ? (data.relatedType as NotificationItem['relatedType']) : 'conversation',
    targetPath: typeof data.targetPath === 'string' ? data.targetPath : '/dashboard',
    createdAt: asDate(data.createdAt),
    read: Boolean(data.read),
    deleted: Boolean(data.deleted),
  }
}

function toSettings(uid: string, data: Record<string, unknown> | undefined): NotificationSettings {
  return {
    uid,
    communities: typeof data?.communities === 'boolean' ? data.communities : true,
    cyberfeed: typeof data?.cyberfeed === 'boolean' ? data.cyberfeed : true,
    contacts: typeof data?.contacts === 'boolean' ? data.contacts : true,
    messages: typeof data?.messages === 'boolean' ? data.messages : true,
    school: typeof data?.school === 'boolean' ? data.school : true,
    profiles: typeof data?.profiles === 'boolean' ? data.profiles : false,
    updatedAt: asDate(data?.updatedAt),
  }
}

export async function ensureNotificationSettings(uid: string) {
  const ref = doc(notificationSettingsCollection, uid)
  const snapshot = await getDoc(ref)
  if (!snapshot.exists()) {
    await setDoc(ref, {
      ...defaultSettings,
      updatedAt: serverTimestamp(),
    })
  }
}

export async function getNotificationSettings(uid: string) {
  await ensureNotificationSettings(uid)
  const snapshot = await getDoc(doc(notificationSettingsCollection, uid))
  return toSettings(uid, snapshot.data() as Record<string, unknown> | undefined)
}

export async function updateNotificationSettings(uid: string, updates: Partial<Omit<NotificationSettings, 'uid' | 'updatedAt'>>) {
  await setDoc(doc(notificationSettingsCollection, uid), {
    ...updates,
    updatedAt: serverTimestamp(),
  }, { merge: true })
}

async function canDeliverNotification(recipientId: string, category: NotificationCategory) {
  const snapshot = await getDoc(doc(notificationSettingsCollection, recipientId))
  const settings = toSettings(recipientId, snapshot.data() as Record<string, unknown> | undefined)
  if (category === 'communities') return settings.communities
  if (category === 'cyberfeed') return settings.cyberfeed
  if (category === 'contacts') return settings.contacts
  if (category === 'messages') return settings.messages
  if (category === 'school') return settings.school
  return settings.profiles
}

export async function createNotification(input: CreateNotificationInput) {
  const actorId = input.actorId ?? auth.currentUser?.uid ?? ''
  if (input.recipientId === actorId && actorId) return null

  const enabled = await canDeliverNotification(input.recipientId, input.category)
  if (!enabled) return null

  const ref = await addDoc(notificationsCollection, {
    recipientId: input.recipientId,
    actorId,
    type: input.type,
    category: input.category,
    title: input.title,
    body: input.body,
    relatedId: input.relatedId,
    relatedType: input.relatedType,
    targetPath: input.targetPath,
    createdAt: serverTimestamp(),
    read: false,
    deleted: false,
  })

  return ref.id
}

export async function getNotificationsPage(uid: string, pageSize = 20, cursor?: string, unreadOnly = false): Promise<NotificationPage> {
  const constraints = [] as Array<ReturnType<typeof where> | ReturnType<typeof orderBy> | ReturnType<typeof startAfter> | ReturnType<typeof limit>>
  constraints.push(where('recipientId', '==', uid))
  constraints.push(where('deleted', '==', false))
  if (unreadOnly) constraints.push(where('read', '==', false))
  constraints.push(orderBy('createdAt', 'desc'))

  if (cursor) {
    const cursorDoc = await getDoc(doc(notificationsCollection, cursor))
    if (cursorDoc.exists()) constraints.push(startAfter(cursorDoc))
  }

  constraints.push(limit(pageSize))

  const snapshot = await getDocs(query(notificationsCollection, ...constraints))
  const notifications = snapshot.docs
    .map((entry) => toNotification(entry.id, entry.data() as Record<string, unknown> | undefined))
    .filter((entry): entry is NotificationItem => entry !== null)

  return {
    notifications,
    nextCursor: snapshot.docs.length === pageSize ? snapshot.docs[snapshot.docs.length - 1]?.id ?? null : null,
    hasMore: snapshot.docs.length === pageSize,
  }
}

export function subscribeNotifications(uid: string, unreadOnly: boolean, onData: (items: NotificationItem[]) => void): Unsubscribe {
  const constraints = [] as Array<ReturnType<typeof where> | ReturnType<typeof orderBy> | ReturnType<typeof limit>>
  constraints.push(where('recipientId', '==', uid))
  constraints.push(where('deleted', '==', false))
  if (unreadOnly) constraints.push(where('read', '==', false))
  constraints.push(orderBy('createdAt', 'desc'))
  constraints.push(limit(30))

  return onSnapshot(query(notificationsCollection, ...constraints), (snapshot) => {
    const notifications = snapshot.docs
      .map((entry) => toNotification(entry.id, entry.data() as Record<string, unknown> | undefined))
      .filter((entry): entry is NotificationItem => entry !== null)
    onData(notifications)
  })
}

export function subscribeUnreadNotificationsCount(uid: string, onCount: (count: number) => void): Unsubscribe {
  const q = query(
    notificationsCollection,
    where('recipientId', '==', uid),
    where('deleted', '==', false),
    where('read', '==', false),
    orderBy('createdAt', 'desc'),
    limit(100),
  )

  return onSnapshot(q, (snapshot) => {
    onCount(snapshot.size)
  })
}

export async function markNotificationRead(notificationId: string) {
  await updateDoc(doc(notificationsCollection, notificationId), {
    read: true,
  })
}

export async function markAllNotificationsRead(uid: string) {
  const snapshot = await getDocs(query(notificationsCollection, where('recipientId', '==', uid), where('deleted', '==', false), where('read', '==', false), limit(100)))
  await Promise.all(snapshot.docs.map((entry) => updateDoc(doc(notificationsCollection, entry.id), { read: true })))
}

export async function deleteNotification(notificationId: string) {
  await updateDoc(doc(notificationsCollection, notificationId), {
    deleted: true,
  })
}

export async function clearAllNotifications(uid: string) {
  const snapshot = await getDocs(query(notificationsCollection, where('recipientId', '==', uid), where('deleted', '==', false), limit(100)))
  await Promise.all(snapshot.docs.map((entry) => updateDoc(doc(notificationsCollection, entry.id), { deleted: true })))
}
