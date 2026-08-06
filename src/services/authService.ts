import {
  EmailAuthProvider,
  applyActionCode,
  checkActionCode,
  createUserWithEmailAndPassword,
  deleteUser,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateEmail,
  updatePassword,
  signOut,
} from 'firebase/auth'
import { collection, doc, getDoc, getDocs, limit, query, where, writeBatch } from 'firebase/firestore'
import { auth, db } from '@/config/firebase'
import { createUserProfile, updateLastLogin } from './userService'
import { buildCyberBullEmail, generateCyberBullUsername } from '@/lib/authIdentity'
import type { CyberBullUser } from '@/types/auth'

export async function loginWithIdentity(domain: string, username: string, password: string) {
  const email = buildCyberBullEmail(username, domain)
  const credential = await signInWithEmailAndPassword(auth, email, password)
  await updateLastLogin(credential.user.uid)
  return credential.user
}

export async function registerCyberBullAccount(params: {
  firstName: string
  lastName: string
  domain: string
  password: string
  language: string
}) {
  const username = generateCyberBullUsername(params.firstName, params.lastName)
  const email = buildCyberBullEmail(username, params.domain)
  const credential = await createUserWithEmailAndPassword(auth, email, params.password)

  const profile: Omit<CyberBullUser, 'createdAt' | 'lastLogin'> = {
    firstName: params.firstName,
    lastName: params.lastName,
    email,
    role: 'student',
    school: params.domain,
    schoolVerified: false,
    language: params.language,
    theme: 'light',
    profilePhoto: '',
    passwordChanged: false,
    accountStatus: 'active',
  }

  try {
    await createUserProfile(credential.user.uid, profile)
  } catch (error) {
    await deleteUser(credential.user)
    throw error
  }

  await updateLastLogin(credential.user.uid)
  await sendEmailVerification(credential.user)
  return credential.user
}

export async function sendResetLinkForIdentity(domain: string, username: string) {
  await sendPasswordResetEmail(auth, buildCyberBullEmail(username, domain))
}

export async function sendPasswordResetToCurrentEmail() {
  const user = auth.currentUser
  if (!user?.email) throw new Error('Authentication required.')
  await sendPasswordResetEmail(auth, user.email)
}

export async function logoutUser() {
  await signOut(auth)
}

export async function sendCurrentUserVerificationEmail() {
  if (!auth.currentUser) throw new Error('Authentication required.')
  await sendEmailVerification(auth.currentUser)
}

export async function confirmEmailActionCode(code: string) {
  await checkActionCode(auth, code)
  await applyActionCode(auth, code)
}

export async function reauthenticateWithPassword(password: string) {
  const user = auth.currentUser
  if (!user || !user.email) throw new Error('Authentication required.')
  const credential = EmailAuthProvider.credential(user.email, password)
  await reauthenticateWithCredential(user, credential)
}

export async function changeCurrentUserPassword(currentPassword: string, newPassword: string) {
  if (newPassword.length < 8) throw new Error('New password must be at least 8 characters long.')
  await reauthenticateWithPassword(currentPassword)
  if (!auth.currentUser) throw new Error('Authentication required.')
  await updatePassword(auth.currentUser, newPassword)
}

export async function changeCurrentUserEmail(currentPassword: string, newEmail: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) {
    throw new Error('Enter a valid email address.')
  }
  await reauthenticateWithPassword(currentPassword)
  if (!auth.currentUser) throw new Error('Authentication required.')
  await updateEmail(auth.currentUser, newEmail.trim())
  await sendEmailVerification(auth.currentUser)
}

export async function deleteCurrentAccount(currentPassword: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required.')
  await reauthenticateWithPassword(currentPassword)

  const userId = user.uid
  const collectionsToClean = ['userSettings', 'notificationSettings', 'users', 'userProfiles', 'profileSettings']

  const [contactDocsByUser, contactDocsByContact, blockedDocsByBlocker, blockedDocsByBlocked, notificationDocs, posts, comments] = await Promise.all([
    getDocs(query(collection(db, 'contacts'), where('userId', '==', userId), limit(200))),
    getDocs(query(collection(db, 'contacts'), where('contactId', '==', userId), limit(200))),
    getDocs(query(collection(db, 'blockedUsers'), where('blockerUid', '==', userId), limit(200))),
    getDocs(query(collection(db, 'blockedUsers'), where('blockedUid', '==', userId), limit(200))),
    getDocs(query(collection(db, 'notifications'), where('recipientId', '==', userId), limit(500))),
    getDocs(query(collection(db, 'posts'), where('authorUid', '==', userId), limit(500))),
    getDocs(query(collection(db, 'comments'), where('authorUid', '==', userId), limit(500))),
  ])

  const deleteRefs = new Set<string>()
  collectionsToClean.forEach((name) => deleteRefs.add(`${name}/${userId}`))
  contactDocsByUser.docs.forEach((entry) => deleteRefs.add(`contacts/${entry.id}`))
  contactDocsByContact.docs.forEach((entry) => deleteRefs.add(`contacts/${entry.id}`))
  blockedDocsByBlocker.docs.forEach((entry) => deleteRefs.add(`blockedUsers/${entry.id}`))
  blockedDocsByBlocked.docs.forEach((entry) => deleteRefs.add(`blockedUsers/${entry.id}`))
  notificationDocs.docs.forEach((entry) => deleteRefs.add(`notifications/${entry.id}`))
  posts.docs.forEach((entry) => deleteRefs.add(`posts/${entry.id}`))
  comments.docs.forEach((entry) => deleteRefs.add(`comments/${entry.id}`))

  const refs = Array.from(deleteRefs).map((path) => doc(db, path))
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db)
    refs.slice(i, i + 400).forEach((ref) => batch.delete(ref))
    await batch.commit()
  }

  await deleteUser(user)
}

export async function exportCurrentUserData() {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required.')

  const userId = user.uid
  const exportCollections = [
    { collectionName: 'users', key: 'user' },
    { collectionName: 'userProfiles', key: 'profile' },
    { collectionName: 'userSettings', key: 'settings' },
    { collectionName: 'profileSettings', key: 'profileSettings' },
    { collectionName: 'notificationSettings', key: 'notificationSettings' },
  ] as const

  const baseEntries = await Promise.all(
    exportCollections.map(async (entry) => {
      const snapshot = await getDoc(doc(db, entry.collectionName, userId))
      return {
        key: entry.key,
        value: snapshot.data() ?? null,
      }
    }),
  )

  const [ownedPosts, comments, media] = await Promise.all([
    getDocs(query(collection(db, 'posts'), where('authorUid', '==', userId), limit(500))),
    getDocs(query(collection(db, 'comments'), where('authorUid', '==', userId), limit(500))),
    getDocs(query(collection(db, 'media'), where('ownerUid', '==', userId), limit(500))),
  ])

  return {
    exportedAt: new Date().toISOString(),
    uid: userId,
    email: user.email,
    core: Object.fromEntries(baseEntries.map((entry) => [entry.key, entry.value])),
    posts: ownedPosts.docs.map((entry) => ({ id: entry.id, ...entry.data() })),
    comments: comments.docs.map((entry) => ({ id: entry.id, ...entry.data() })),
    media: media.docs.map((entry) => ({ id: entry.id, ...entry.data() })),
  }
}
