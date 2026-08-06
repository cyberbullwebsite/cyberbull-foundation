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
import type { BlockedUser, ContactEntry, ContactRequest, Conversation, Message } from '@/types/messaging'
import { asDate } from '@/lib/firebaseDate'
import { createNotification } from '@/services/notificationService'

const contactsCollection = collection(db, 'contacts')
const contactRequestsCollection = collection(db, 'contactRequests')
const conversationsCollection = collection(db, 'conversations')
const messagesCollection = collection(db, 'messages')
const blockedUsersCollection = collection(db, 'blockedUsers')

export interface SearchUserResult {
  uid: string
  firstName: string
  lastName: string
  school: string
  email: string
}

function toContactEntry(id: string, data: Record<string, unknown> | undefined): ContactEntry | null {
  if (!data) return null
  return {
    id,
    userId: typeof data.userId === 'string' ? data.userId : '',
    contactId: typeof data.contactId === 'string' ? data.contactId : '',
    contactName: typeof data.contactName === 'string' ? data.contactName : '',
    contactEmail: typeof data.contactEmail === 'string' ? data.contactEmail : '',
    createdAt: asDate(data.createdAt),
  }
}

function toContactRequest(id: string, data: Record<string, unknown> | undefined): ContactRequest | null {
  if (!data) return null
  return {
    id,
    fromUid: typeof data.fromUid === 'string' ? data.fromUid : '',
    toUid: typeof data.toUid === 'string' ? data.toUid : '',
    message: typeof data.message === 'string' ? data.message : '',
    status: typeof data.status === 'string' ? (data.status as ContactRequest['status']) : 'pending',
    introSent: typeof data.introSent === 'boolean' ? data.introSent : false,
    createdAt: asDate(data.createdAt),
    updatedAt: asDate(data.updatedAt),
  }
}

function toConversation(id: string, data: Record<string, unknown> | undefined): Conversation | null {
  if (!data) return null
  return {
    id,
    participantIds: Array.isArray(data.participantIds) ? data.participantIds.filter((value): value is string => typeof value === 'string') : [],
    lastMessage: typeof data.lastMessage === 'string' ? data.lastMessage : '',
    lastMessageAt: asDate(data.lastMessageAt),
    updatedAt: asDate(data.updatedAt),
    unreadCount: typeof data.unreadCount === 'number' ? data.unreadCount : 0,
    createdAt: asDate(data.createdAt),
  }
}

function toMessage(id: string, data: Record<string, unknown> | undefined): Message | null {
  if (!data) return null
  return {
    id,
    conversationId: typeof data.conversationId === 'string' ? data.conversationId : '',
    senderUid: typeof data.senderUid === 'string' ? data.senderUid : '',
    body: typeof data.body === 'string' ? data.body : '',
    createdAt: asDate(data.createdAt),
    editedAt: asDate(data.editedAt),
    deletedForMe: typeof data.deletedForMe === 'boolean' ? data.deletedForMe : false,
    deletedForEveryone: typeof data.deletedForEveryone === 'boolean' ? data.deletedForEveryone : false,
    readAt: asDate(data.readAt),
  }
}

function toBlockedUser(id: string, data: Record<string, unknown> | undefined): BlockedUser | null {
  if (!data) return null
  return {
    id,
    blockerUid: typeof data.blockerUid === 'string' ? data.blockerUid : '',
    blockedUid: typeof data.blockedUid === 'string' ? data.blockedUid : '',
    createdAt: asDate(data.createdAt),
  }
}

export function subscribeContacts(uid: string, onData: (contacts: ContactEntry[]) => void): Unsubscribe {
  const q = query(contactsCollection, where('userId', '==', uid), limit(50))
  return onSnapshot(q, (snapshot) => {
    const contacts = snapshot.docs
      .map((docSnapshot) => toContactEntry(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is ContactEntry => value !== null)
      .sort((left, right) => (right.createdAt?.getTime() ?? 0) - (left.createdAt?.getTime() ?? 0))
    onData(contacts)
  })
}

export function subscribeIncomingRequests(uid: string, onData: (requests: ContactRequest[]) => void): Unsubscribe {
  const q = query(contactRequestsCollection, where('toUid', '==', uid), where('status', '==', 'pending'), limit(50))
  return onSnapshot(q, (snapshot) => {
    const requests = snapshot.docs
      .map((docSnapshot) => toContactRequest(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is ContactRequest => value !== null)
      .sort((left, right) => (right.createdAt?.getTime() ?? 0) - (left.createdAt?.getTime() ?? 0))
    onData(requests)
  })
}

export function subscribeOutgoingRequests(uid: string, onData: (requests: ContactRequest[]) => void): Unsubscribe {
  const q = query(contactRequestsCollection, where('fromUid', '==', uid), where('status', '==', 'pending'), limit(50))
  return onSnapshot(q, (snapshot) => {
    const requests = snapshot.docs
      .map((docSnapshot) => toContactRequest(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is ContactRequest => value !== null)
      .sort((left, right) => (right.createdAt?.getTime() ?? 0) - (left.createdAt?.getTime() ?? 0))
    onData(requests)
  })
}

export function subscribeConversations(uid: string, onData: (conversations: Conversation[]) => void): Unsubscribe {
  const q = query(conversationsCollection, where('participantIds', 'array-contains', uid), orderBy('updatedAt', 'desc'), limit(100))
  return onSnapshot(q, (snapshot) => {
    const conversations = snapshot.docs
      .map((docSnapshot) => toConversation(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is Conversation => value !== null)
    onData(conversations)
  })
}

export function subscribeMessages(conversationId: string, onData: (messages: Message[]) => void): Unsubscribe {
  const q = query(messagesCollection, where('conversationId', '==', conversationId), orderBy('createdAt', 'asc'), limit(300))
  return onSnapshot(q, (snapshot) => {
    const messages = snapshot.docs
      .map((docSnapshot) => toMessage(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is Message => value !== null)
    onData(messages)
  })
}

export async function searchUsers(searchTerm: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required.')

  const normalized = searchTerm.trim().toLowerCase()
  if (!normalized) return []

  const snapshot = await getDocs(query(collection(db, 'users'), limit(20)))
  return snapshot.docs
    .map((docSnapshot) => ({ uid: docSnapshot.id, data: docSnapshot.data() as Record<string, unknown> }))
    .map((entry) => ({
      uid: String(entry.uid ?? ''),
      firstName: String(entry.data.firstName ?? ''),
      lastName: String(entry.data.lastName ?? ''),
      school: String(entry.data.school ?? ''),
      email: String(entry.data.email ?? ''),
    }))
    .filter((entry) => entry.uid !== user.uid)
    .filter((entry) => `${entry.firstName ?? ''} ${entry.lastName ?? ''}`.toLowerCase().includes(normalized) || (entry.school ?? '').toLowerCase().includes(normalized))
}

export async function getContacts(uid: string) {
  const q = query(contactsCollection, where('userId', '==', uid), limit(50))
  const snapshot = await getDocs(q)
  return snapshot.docs
    .map((docSnapshot) => toContactEntry(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
    .filter((value): value is ContactEntry => value !== null)
    .sort((left, right) => (right.createdAt?.getTime() ?? 0) - (left.createdAt?.getTime() ?? 0))
}

export async function sendContactRequest(toUid: string, message: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required.')

  const existing = await getDocs(query(contactRequestsCollection, where('fromUid', '==', user.uid), where('toUid', '==', toUid), limit(1)))
  if (!existing.empty) throw new Error('A request is already pending.')

  const introRef = await addDoc(contactRequestsCollection, {
    fromUid: user.uid,
    toUid,
    message,
    status: 'pending',
    introSent: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })

  await createNotification({
    recipientId: toUid,
    type: 'contact-request-received',
    category: 'contacts',
    title: 'New contact request',
    body: 'A student wants to connect with you.',
    relatedId: introRef.id,
    relatedType: 'contact-request',
    targetPath: `/students/${user.uid}`,
  })

  return introRef.id
}

export async function respondToContactRequest(requestId: string, decision: 'accepted' | 'declined') {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required.')

  const requestRef = doc(contactRequestsCollection, requestId)
  const snapshot = await getDoc(requestRef)
  if (!snapshot.exists()) throw new Error('Request not found.')

  const request = snapshot.data() as Record<string, unknown>
  if (request.toUid !== user.uid) throw new Error('You can only respond to requests sent to you.')

  await updateDoc(requestRef, {
    status: decision,
    updatedAt: serverTimestamp(),
  })

  if (decision === 'accepted') {
    const pairId = [request.fromUid, request.toUid].sort().join(':')
    await setDoc(doc(contactsCollection, pairId), {
      userId: request.fromUid,
      contactId: request.toUid,
      contactName: '',
      contactEmail: '',
      createdAt: serverTimestamp(),
    })
    await setDoc(doc(contactsCollection, `${request.toUid}:${request.fromUid}`), {
      userId: request.toUid,
      contactId: request.fromUid,
      contactName: '',
      contactEmail: '',
      createdAt: serverTimestamp(),
    })
  }

  await createNotification({
    recipientId: String(request.fromUid),
    type: decision === 'accepted' ? 'contact-request-accepted' : 'contact-request-declined',
    category: 'contacts',
    title: decision === 'accepted' ? 'Contact request accepted' : 'Contact request declined',
    body: decision === 'accepted' ? 'Your contact request was accepted.' : 'Your contact request was declined.',
    relatedId: requestId,
    relatedType: 'contact-request',
    targetPath: `/students/${user.uid}`,
  })
}

export async function removeContact(contactId: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required.')

  const snapshot = await getDocs(query(contactsCollection, where('userId', '==', user.uid), where('contactId', '==', contactId), limit(1)))
  if (!snapshot.empty) {
    await deleteDoc(doc(contactsCollection, snapshot.docs[0].id))
  }

  const mirrorSnapshot = await getDocs(query(contactsCollection, where('userId', '==', contactId), where('contactId', '==', user.uid), limit(1)))
  if (!mirrorSnapshot.empty) {
    await deleteDoc(doc(contactsCollection, mirrorSnapshot.docs[0].id))
  }
}

export async function getIncomingRequests(uid: string) {
  const q = query(contactRequestsCollection, where('toUid', '==', uid), where('status', '==', 'pending'), limit(50))
  const snapshot = await getDocs(q)
  return snapshot.docs
    .map((docSnapshot) => toContactRequest(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
    .filter((value): value is ContactRequest => value !== null)
    .sort((left, right) => (right.createdAt?.getTime() ?? 0) - (left.createdAt?.getTime() ?? 0))
}

export async function getOutgoingRequests(uid: string) {
  const q = query(contactRequestsCollection, where('fromUid', '==', uid), where('status', '==', 'pending'), limit(50))
  const snapshot = await getDocs(q)
  return snapshot.docs
    .map((docSnapshot) => toContactRequest(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
    .filter((value): value is ContactRequest => value !== null)
    .sort((left, right) => (right.createdAt?.getTime() ?? 0) - (left.createdAt?.getTime() ?? 0))
}

export async function blockUser(targetUid: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required.')

  const blockRef = doc(blockedUsersCollection, `${user.uid}:${targetUid}`)
  await setDoc(blockRef, {
    blockerUid: user.uid,
    blockedUid: targetUid,
    createdAt: serverTimestamp(),
  })
}

export async function unblockUser(targetUid: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required.')

  const blockRef = doc(blockedUsersCollection, `${user.uid}:${targetUid}`)
  await deleteDoc(blockRef)
}

export async function getBlockedUsers(uid: string) {
  const q = query(blockedUsersCollection, where('blockerUid', '==', uid), limit(50))
  const snapshot = await getDocs(q)
  return snapshot.docs
    .map((docSnapshot) => toBlockedUser(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
    .filter((value): value is BlockedUser => value !== null)
    .sort((left, right) => (right.createdAt?.getTime() ?? 0) - (left.createdAt?.getTime() ?? 0))
}

export async function getOrCreateConversation(otherUid: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required.')

  const participantIds = [user.uid, otherUid].sort()
  const q = query(conversationsCollection, where('participantIds', 'array-contains', user.uid), orderBy('updatedAt', 'desc'), limit(100))
  const snapshot = await getDocs(q)
  const existing = snapshot.docs.find((docSnapshot) => {
    const entry = toConversation(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined)
    return entry?.participantIds.every((participant) => participantIds.includes(participant)) && entry.participantIds.length === 2
  })

  if (existing) return existing.id

  const newConversation = await addDoc(conversationsCollection, {
    participantIds,
    lastMessage: '',
    lastMessageAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    unreadCount: 0,
    createdAt: serverTimestamp(),
  })

  return newConversation.id
}

export async function getConversations(uid: string) {
  const q = query(conversationsCollection, where('participantIds', 'array-contains', uid), orderBy('updatedAt', 'desc'), limit(50))
  const snapshot = await getDocs(q)
  return snapshot.docs
    .map((docSnapshot) => toConversation(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
    .filter((value): value is Conversation => value !== null)
}

export async function sendMessage(conversationId: string, body: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required.')

  const conversationRef = doc(conversationsCollection, conversationId)
  const conversationSnapshot = await getDoc(conversationRef)
  if (!conversationSnapshot.exists()) throw new Error('Conversation not found.')

  const conversation = conversationSnapshot.data() as Record<string, unknown>
  const participantIds = Array.isArray(conversation.participantIds) ? conversation.participantIds.filter((value): value is string => typeof value === 'string') : []
  const otherUid = participantIds.find((participant) => participant !== user.uid)
  if (!otherUid) throw new Error('Conversation requires another participant.')

  const acceptedContactQuery = query(contactsCollection, where('userId', '==', user.uid), where('contactId', '==', otherUid), limit(1))
  const acceptedContactSnapshot = await getDocs(acceptedContactQuery)
  const isContact = !acceptedContactSnapshot.empty
  let isIntroMessage = false

  if (!isContact) {
    const outgoingSnapshot = await getDocs(query(contactRequestsCollection, where('fromUid', '==', user.uid), where('toUid', '==', otherUid), limit(1)))
    const incomingSnapshot = await getDocs(query(contactRequestsCollection, where('fromUid', '==', otherUid), where('toUid', '==', user.uid), limit(1)))

    const pendingRequest = outgoingSnapshot.docs[0]
      ? toContactRequest(outgoingSnapshot.docs[0].id, outgoingSnapshot.docs[0].data() as Record<string, unknown> | undefined)
      : null
    const incomingRequest = incomingSnapshot.docs[0]
      ? toContactRequest(incomingSnapshot.docs[0].id, incomingSnapshot.docs[0].data() as Record<string, unknown> | undefined)
      : null
    const existingRequest = pendingRequest ?? incomingRequest

    if (!existingRequest) {
      throw new Error('You need to request contact before sending a message.')
    }

    if (existingRequest.status !== 'pending') {
      throw new Error(existingRequest.status === 'declined' ? 'This contact request was declined.' : 'This contact request has already been accepted.')
    }

    const existingMessagesSnapshot = await getDocs(query(messagesCollection, where('conversationId', '==', conversationId), limit(2)))
    if (!existingMessagesSnapshot.empty) {
      throw new Error('You can only send one introductory message before the request is accepted.')
    }
    isIntroMessage = true
  }

  await addDoc(messagesCollection, {
    conversationId,
    senderUid: user.uid,
    body,
    createdAt: serverTimestamp(),
    editedAt: null,
    deletedForMe: false,
    deletedForEveryone: false,
    readAt: null,
  })

  await updateDoc(conversationRef, {
    lastMessage: body,
    lastMessageAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    unreadCount: 0,
  })

  await createNotification({
    recipientId: otherUid,
    type: isIntroMessage ? 'message-intro-received' : 'message-private-received',
    category: 'messages',
    title: isIntroMessage ? 'Introductory message received' : 'New private message',
    body: isIntroMessage ? 'A student sent you an introductory message.' : 'You received a new private message.',
    relatedId: conversationId,
    relatedType: 'conversation',
    targetPath: '/messages',
  })
}

export function subscribeUnreadMessageNotificationCount(uid: string, onCount: (count: number) => void): Unsubscribe {
  const q = query(
    collection(db, 'notifications'),
    where('recipientId', '==', uid),
    where('deleted', '==', false),
    where('read', '==', false),
    where('category', '==', 'messages'),
    orderBy('createdAt', 'desc'),
    limit(100),
  )

  return onSnapshot(q, (snapshot) => {
    onCount(snapshot.size)
  })
}

export async function getMessages(conversationId: string) {
  const q = query(messagesCollection, where('conversationId', '==', conversationId), orderBy('createdAt', 'asc'), limit(100))
  const snapshot = await getDocs(q)
  return snapshot.docs.map((docSnapshot) => toMessage(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined)).filter((value): value is Message => value !== null)
}

export async function markConversationRead(conversationId: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required.')

  const q = query(
    messagesCollection,
    where('conversationId', '==', conversationId),
    where('readAt', '==', null),
    orderBy('createdAt', 'asc'),
    limit(300),
  )
  const snapshot = await getDocs(q)
  await Promise.all(
    snapshot.docs
      .filter((docSnapshot) => docSnapshot.data().senderUid !== user.uid)
      .map((docSnapshot) => updateDoc(doc(messagesCollection, docSnapshot.id), { readAt: serverTimestamp() })),
  )
  await updateDoc(doc(conversationsCollection, conversationId), { unreadCount: 0 })
}

export async function deleteMessage(messageId: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required.')

  const messageRef = doc(messagesCollection, messageId)
  const snapshot = await getDoc(messageRef)
  if (!snapshot.exists()) return

  const message = snapshot.data() as Record<string, unknown>
  if (message.senderUid === user.uid) {
    await updateDoc(messageRef, { deletedForEveryone: true })
  } else {
    await updateDoc(messageRef, { deletedForMe: true })
  }
}
