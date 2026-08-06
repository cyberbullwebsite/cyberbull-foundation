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
  startAfter,
  type Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore'
import { auth, db } from '@/config/firebase'
import type { FeedComment, FeedMediaItem, FeedPost, FeedPostVisibility } from '@/types/post'
import { asDate } from '@/lib/firebaseDate'
import { createNotification } from '@/services/notificationService'
import { deleteFromSupabaseStorage, uploadToSupabaseStorage } from '@/lib/supabase'

const postsCollection = collection(db, 'posts')
const commentsCollection = collection(db, 'comments')
const likesCollection = collection(db, 'likes')
const mediaCollection = collection(db, 'media')
const userProfilesCollection = collection(db, 'userProfiles')

function extractMentions(text: string) {
  const matches = text.match(/@([a-zA-Z0-9._-]{2,30})/g) ?? []
  const handles = matches.map((token) => token.slice(1).toLowerCase())
  return [...new Set(handles)].slice(0, 10)
}

async function notifyMentionedUsers(sourceText: string, actorUid: string, postId: string) {
  const usernames = extractMentions(sourceText)
  if (!usernames.length) return

  const profileSnapshots = await Promise.all(
    usernames.map((username) => getDocs(query(userProfilesCollection, where('usernameLower', '==', username), limit(1)))),
  )

  await Promise.all(
    profileSnapshots
      .map((snapshot) => snapshot.docs[0])
      .filter(Boolean)
      .map((profileDoc) => String(profileDoc.data().uid ?? profileDoc.id))
      .filter((uid) => uid !== actorUid)
      .map((recipientId) =>
        createNotification({
          recipientId,
          type: 'feed-mentioned',
          category: 'cyberfeed',
          title: 'You were mentioned',
          body: 'Someone mentioned you in CyberFeed.',
          relatedId: postId,
          relatedType: 'post',
          targetPath: '/feed',
        }),
      ),
  )
}

function toPost(id: string, data: Record<string, unknown> | undefined): FeedPost | null {
  if (!data) return null

  return {
    id,
    authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
    authorName: typeof data.authorName === 'string' ? data.authorName : '',
    authorAvatar: typeof data.authorAvatar === 'string' ? data.authorAvatar : '',
    body: typeof data.body === 'string' ? data.body : '',
    caption: typeof data.caption === 'string' ? data.caption : '',
    visibility: typeof data.visibility === 'string' ? (data.visibility as FeedPostVisibility) : 'public',
    kind: typeof data.kind === 'string' ? (data.kind as FeedPost['kind']) : 'text',
    communityId: typeof data.communityId === 'string' ? data.communityId : '',
    communityName: typeof data.communityName === 'string' ? data.communityName : '',
    profileUid: typeof data.profileUid === 'string' ? data.profileUid : '',
    createdAt: asDate(data.createdAt),
    editedAt: asDate(data.editedAt),
    mediaIds: Array.isArray(data.mediaIds) ? data.mediaIds.filter((value): value is string => typeof value === 'string') : [],
    media: [],
    likeCount: typeof data.likeCount === 'number' ? data.likeCount : 0,
    commentCount: typeof data.commentCount === 'number' ? data.commentCount : 0,
    likedByMe: false,
  }
}

function toComment(id: string, data: Record<string, unknown> | undefined): FeedComment | null {
  if (!data) return null

  return {
    id,
    postId: typeof data.postId === 'string' ? data.postId : '',
    parentId: typeof data.parentId === 'string' ? data.parentId : null,
    authorUid: typeof data.authorUid === 'string' ? data.authorUid : '',
    authorName: typeof data.authorName === 'string' ? data.authorName : '',
    authorAvatar: typeof data.authorAvatar === 'string' ? data.authorAvatar : '',
    body: typeof data.body === 'string' ? data.body : '',
    createdAt: asDate(data.createdAt),
    editedAt: asDate(data.editedAt),
  }
}

function toMediaItem(id: string, data: Record<string, unknown> | undefined): FeedMediaItem | null {
  if (!data) return null

  return {
    id,
    postId: typeof data.postId === 'string' ? data.postId : '',
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : '',
    type: typeof data.type === 'string' ? (data.type as FeedMediaItem['type']) : 'image',
    url: typeof data.url === 'string' ? data.url : '',
    storagePath: typeof data.storagePath === 'string' ? data.storagePath : '',
    mimeType: typeof data.mimeType === 'string' ? data.mimeType : '',
    size: typeof data.size === 'number' ? data.size : 0,
    createdAt: asDate(data.createdAt),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
  }
}

async function getMediaItems(postId: string) {
  const q = query(mediaCollection, where('postId', '==', postId), orderBy('sortOrder', 'asc'))
  const snapshot = await getDocs(q)
  return snapshot.docs.map((docSnapshot) => toMediaItem(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined)).filter((value): value is FeedMediaItem => value !== null)
}

async function getMediaItemsForPosts(postIds: string[]) {
  const groups = new Map<string, FeedMediaItem[]>()
  if (!postIds.length) return groups

  for (let index = 0; index < postIds.length; index += 30) {
    const chunk = postIds.slice(index, index + 30)
    const snapshot = await getDocs(query(mediaCollection, where('postId', 'in', chunk), orderBy('sortOrder', 'asc')))

    snapshot.docs
      .map((docSnapshot) => toMediaItem(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is FeedMediaItem => value !== null)
      .forEach((item) => {
        const current = groups.get(item.postId) ?? []
        current.push(item)
        groups.set(item.postId, current)
      })
  }

  return groups
}

async function hydratePost(post: FeedPost) {
  const user = auth.currentUser
  const [media, likeSnapshot] = await Promise.all([
    getMediaItems(post.id),
    user ? getDoc(doc(likesCollection, `${post.id}:${user.uid}`)) : Promise.resolve(null),
  ])

  return {
    ...post,
    media,
    likedByMe: Boolean(user && likeSnapshot?.exists()),
  }
}

async function hydratePosts(posts: FeedPost[]) {
  if (!posts.length) return []

  const user = auth.currentUser
  const [mediaMap, likeSnapshots] = await Promise.all([
    getMediaItemsForPosts(posts.map((post) => post.id)),
    user
      ? Promise.all(posts.map((post) => getDoc(doc(likesCollection, `${post.id}:${user.uid}`))))
      : Promise.resolve([]),
  ])

  return posts.map((post, index) => ({
    ...post,
    media: mediaMap.get(post.id) ?? [],
    likedByMe: Boolean(user && likeSnapshots[index]?.exists()),
  }))
}

async function getCurrentUserRole() {
  const user = auth.currentUser
  if (!user) return null

  const snapshot = await getDoc(doc(db, 'users', user.uid))
  const payload = snapshot.data() as Record<string, unknown> | undefined
  return typeof payload?.role === 'string' ? (payload.role as string) : null
}

async function canModeratePost(post: Record<string, unknown>) {
  const user = auth.currentUser
  if (!user) return false

  const role = await getCurrentUserRole()
  if (role && ['admin', 'owner'].includes(role)) return true

  const communityId = typeof post.communityId === 'string' ? post.communityId : ''
  if (!communityId) return false

  const membershipSnapshot = await getDoc(doc(db, 'communityMembers', `${communityId}:${user.uid}`))
  const membership = membershipSnapshot.data() as Record<string, unknown> | undefined
  return membership?.role === 'owner' || membership?.role === 'moderator'
}

async function uploadMediaFiles(files: File[], ownerUid: string, postId: string) {
  const compressedFiles = await Promise.all(files.map((file) => maybeCompressImage(file)))
  const items: FeedMediaItem[] = []

  for (const [index, file] of compressedFiles.entries()) {
    const storagePath = `media/posts/${postId}/${Date.now()}-${index}-${file.name}`
    const { publicUrl } = await uploadToSupabaseStorage(file, 'media', storagePath)
    const itemRef = await addDoc(mediaCollection, {
      postId,
      ownerUid,
      type: file.type.startsWith('video') ? 'video' : 'image',
      url: publicUrl,
      storagePath,
      mimeType: file.type,
      size: file.size,
      createdAt: serverTimestamp(),
      sortOrder: index,
    })

    items.push({
      id: itemRef.id,
      postId,
      ownerUid,
      type: file.type.startsWith('video') ? 'video' : 'image',
      url: publicUrl,
      storagePath,
      mimeType: file.type,
      size: file.size,
      createdAt: null,
      sortOrder: index,
    })
  }

  return items
}

async function maybeCompressImage(file: File) {
  if (!file.type.startsWith('image/')) return file
  if (file.size <= 1_500_000) return file

  const bitmap = await createImageBitmap(file)
  const maxWidth = 1920
  const ratio = Math.min(1, maxWidth / bitmap.width)
  const width = Math.max(1, Math.round(bitmap.width * ratio))
  const height = Math.max(1, Math.round(bitmap.height * ratio))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return file
  ctx.drawImage(bitmap, 0, 0, width, height)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
  if (!blob) return file
  return new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' })
}

export async function createPost(input: { body: string; caption?: string; visibility?: FeedPostVisibility; communityId?: string; communityName?: string; profileUid?: string; files?: File[]; onUploadProgress?: (progress: number) => void }) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to create a post.')

  const postRef = await addDoc(postsCollection, {
    authorUid: user.uid,
    authorName: user.displayName ?? 'Student',
    authorAvatar: '',
    body: input.body,
    caption: input.caption ?? '',
    visibility: input.visibility ?? 'public',
    kind: 'text',
    communityId: input.communityId ?? '',
    communityName: input.communityName ?? '',
    profileUid: input.profileUid ?? '',
    createdAt: serverTimestamp(),
    editedAt: null,
    mediaIds: [],
    likeCount: 0,
    commentCount: 0,
  })

  let mediaItems: FeedMediaItem[] = []
  if (input.files?.length) {
    input.onUploadProgress?.(0.1)
    mediaItems = await uploadMediaFiles(input.files, user.uid, postRef.id)
    input.onUploadProgress?.(0.9)
    const mediaIds = mediaItems.map((item) => item.id)
    await updateDoc(postRef, { kind: mediaItems.some((item) => item.type === 'video') ? 'video' : 'mixed', mediaIds })
    input.onUploadProgress?.(1)
  }

  await notifyMentionedUsers(`${input.body} ${input.caption ?? ''}`, user.uid, postRef.id)

  return { postId: postRef.id, mediaItems }
}

export function subscribePostsFeed(pageSize: number, onData: (posts: FeedPost[]) => void): Unsubscribe {
  const q = query(postsCollection, orderBy('createdAt', 'desc'), limit(pageSize))
  let version = 0
  return onSnapshot(q, async (snapshot) => {
    const currentVersion = ++version
    const posts = snapshot.docs
      .map((docSnapshot) => toPost(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is FeedPost => value !== null)
    const hydrated = await hydratePosts(posts)
    if (currentVersion === version) {
      onData(hydrated)
    }
  })
}

export function subscribeCommunityPosts(communityId: string, pageSize: number, onData: (posts: FeedPost[]) => void): Unsubscribe {
  const q = query(postsCollection, where('communityId', '==', communityId), orderBy('createdAt', 'desc'), limit(pageSize))
  let version = 0
  return onSnapshot(q, async (snapshot) => {
    const currentVersion = ++version
    const posts = snapshot.docs
      .map((docSnapshot) => toPost(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is FeedPost => value !== null)
    const hydrated = await hydratePosts(posts)
    if (currentVersion === version) {
      onData(hydrated)
    }
  })
}

export function subscribeProfilePosts(profileUid: string, pageSize: number, onData: (posts: FeedPost[]) => void): Unsubscribe {
  const q = query(postsCollection, where('profileUid', '==', profileUid), orderBy('createdAt', 'desc'), limit(pageSize))
  let version = 0
  return onSnapshot(q, async (snapshot) => {
    const currentVersion = ++version
    const posts = snapshot.docs
      .map((docSnapshot) => toPost(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is FeedPost => value !== null)
    const hydrated = await hydratePosts(posts)
    if (currentVersion === version) {
      onData(hydrated)
    }
  })
}

export function subscribeComments(postId: string, onData: (comments: FeedComment[]) => void): Unsubscribe {
  const q = query(commentsCollection, where('postId', '==', postId), orderBy('createdAt', 'asc'))
  return onSnapshot(q, (snapshot) => {
    const comments = snapshot.docs
      .map((docSnapshot) => toComment(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined))
      .filter((value): value is FeedComment => value !== null)
    onData(comments)
  })
}

export async function getPostsFeed(pageSize = 12, cursor?: string) {
  let q = query(postsCollection, orderBy('createdAt', 'desc'), limit(pageSize))
  if (cursor) {
    const cursorDoc = await getDoc(doc(postsCollection, cursor))
    if (cursorDoc.exists()) q = query(postsCollection, orderBy('createdAt', 'desc'), startAfter(cursorDoc), limit(pageSize))
  }

  const snapshot = await getDocs(q)
  const posts = snapshot.docs.map((docSnapshot) => toPost(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined)).filter((value): value is FeedPost => value !== null)
  const hydrated = await hydratePosts(posts)
  return {
    posts: hydrated,
    nextCursor: snapshot.docs.length === pageSize ? snapshot.docs[snapshot.docs.length - 1]?.id ?? null : null,
    hasMore: snapshot.docs.length === pageSize,
  }
}

export async function getCommunityPosts(communityId: string, pageSize = 12, cursor?: string) {
  let q = query(postsCollection, where('communityId', '==', communityId), orderBy('createdAt', 'desc'), limit(pageSize))
  if (cursor) {
    const cursorDoc = await getDoc(doc(postsCollection, cursor))
    if (cursorDoc.exists()) q = query(postsCollection, where('communityId', '==', communityId), orderBy('createdAt', 'desc'), startAfter(cursorDoc), limit(pageSize))
  }

  const snapshot = await getDocs(q)
  const posts = snapshot.docs.map((docSnapshot) => toPost(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined)).filter((value): value is FeedPost => value !== null)
  const hydrated = await hydratePosts(posts)
  return {
    posts: hydrated,
    nextCursor: snapshot.docs.length === pageSize ? snapshot.docs[snapshot.docs.length - 1]?.id ?? null : null,
    hasMore: snapshot.docs.length === pageSize,
  }
}

export async function getProfilePosts(profileUid: string, pageSize = 12, cursor?: string) {
  let q = query(postsCollection, where('profileUid', '==', profileUid), orderBy('createdAt', 'desc'), limit(pageSize))
  if (cursor) {
    const cursorDoc = await getDoc(doc(postsCollection, cursor))
    if (cursorDoc.exists()) q = query(postsCollection, where('profileUid', '==', profileUid), orderBy('createdAt', 'desc'), startAfter(cursorDoc), limit(pageSize))
  }

  const snapshot = await getDocs(q)
  const posts = snapshot.docs.map((docSnapshot) => toPost(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined)).filter((value): value is FeedPost => value !== null)
  const hydrated = await hydratePosts(posts)
  return {
    posts: hydrated,
    nextCursor: snapshot.docs.length === pageSize ? snapshot.docs[snapshot.docs.length - 1]?.id ?? null : null,
    hasMore: snapshot.docs.length === pageSize,
  }
}

export async function getPostById(postId: string) {
  const snapshot = await getDoc(doc(postsCollection, postId))
  const post = toPost(snapshot.id, snapshot.data() as Record<string, unknown> | undefined)
  return post ? hydratePost(post) : null
}

export async function updatePost(postId: string, body: string, caption: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to edit a post.')

  const postRef = doc(postsCollection, postId)
  const snapshot = await getDoc(postRef)
  if (!snapshot.exists()) throw new Error('Post not found.')

  const post = snapshot.data() as Record<string, unknown>
  if (post.authorUid !== user.uid) throw new Error('You can only edit your own posts.')

  await updateDoc(postRef, { body, caption, editedAt: serverTimestamp() })
}

export async function deletePost(postId: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to delete a post.')

  const postRef = doc(postsCollection, postId)
  const snapshot = await getDoc(postRef)
  if (!snapshot.exists()) throw new Error('Post not found.')

  const post = snapshot.data() as Record<string, unknown>
  if (post.authorUid !== user.uid && !(await canModeratePost(post))) throw new Error('You can only delete your own posts or moderate this community.')

  const mediaSnapshot = await getDocs(query(mediaCollection, where('postId', '==', postId)))
  await Promise.all(mediaSnapshot.docs.map(async (mediaDoc) => {
    const mediaPayload = mediaDoc.data() as Record<string, unknown>
    const storagePath = typeof mediaPayload.storagePath === 'string' ? mediaPayload.storagePath : ''
    if (storagePath) {
      await deleteFromSupabaseStorage('media', storagePath)
    }
    await deleteDoc(doc(mediaCollection, mediaDoc.id))
  }))

  await deleteDoc(postRef)
}

export async function likePost(postId: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to like a post.')

  const likeRef = doc(likesCollection, `${postId}:${user.uid}`)
  const likeSnapshot = await getDoc(likeRef)
  if (likeSnapshot.exists()) return

  await setDoc(likeRef, { postId, uid: user.uid, createdAt: serverTimestamp() })

  const postRef = doc(postsCollection, postId)
  const snapshot = await getDoc(postRef)
  if (snapshot.exists()) {
    const post = snapshot.data() as Record<string, unknown>
    const likeCount = typeof post.likeCount === 'number' ? post.likeCount : 0
    await updateDoc(postRef, { likeCount: likeCount + 1 })

    if (typeof post.authorUid === 'string' && post.authorUid !== user.uid) {
      await createNotification({
        recipientId: post.authorUid,
        type: 'feed-post-liked',
        category: 'cyberfeed',
        title: 'Your post was liked',
        body: 'Someone liked your CyberFeed post.',
        relatedId: postId,
        relatedType: 'post',
        targetPath: '/feed',
      })
    }
  }
}

export async function unlikePost(postId: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to unlike a post.')

  const likeRef = doc(likesCollection, `${postId}:${user.uid}`)
  const snapshot = await getDoc(likeRef)
  if (!snapshot.exists()) return

  await deleteDoc(likeRef)

  const postRef = doc(postsCollection, postId)
  const postSnapshot = await getDoc(postRef)
  if (postSnapshot.exists()) {
    const post = postSnapshot.data() as Record<string, unknown>
    const likeCount = typeof post.likeCount === 'number' ? post.likeCount : 0
    await updateDoc(postRef, { likeCount: Math.max(0, likeCount - 1) })
  }
}

export async function createComment(postId: string, body: string, parentId?: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to comment.')

  const commentRef = await addDoc(commentsCollection, {
    postId,
    parentId: parentId ?? null,
    authorUid: user.uid,
    authorName: user.displayName ?? 'Student',
    authorAvatar: '',
    body,
    createdAt: serverTimestamp(),
    editedAt: null,
  })

  const postRef = doc(postsCollection, postId)
  const snapshot = await getDoc(postRef)
  if (snapshot.exists()) {
    const post = snapshot.data() as Record<string, unknown>
    const commentCount = typeof post.commentCount === 'number' ? post.commentCount : 0
    await updateDoc(postRef, { commentCount: commentCount + 1 })

    const postAuthorUid = typeof post.authorUid === 'string' ? post.authorUid : ''
    if (postAuthorUid && postAuthorUid !== user.uid) {
      await createNotification({
        recipientId: postAuthorUid,
        type: 'feed-commented',
        category: 'cyberfeed',
        title: 'New comment on your post',
        body: 'Someone commented on your CyberFeed post.',
        relatedId: postId,
        relatedType: 'post',
        targetPath: '/feed',
      })
    }
  }

  if (parentId) {
    const parentSnapshot = await getDoc(doc(commentsCollection, parentId))
    if (parentSnapshot.exists()) {
      const parent = parentSnapshot.data() as Record<string, unknown>
      const parentAuthorUid = typeof parent.authorUid === 'string' ? parent.authorUid : ''
      if (parentAuthorUid && parentAuthorUid !== user.uid) {
        await createNotification({
          recipientId: parentAuthorUid,
          type: 'feed-comment-replied',
          category: 'cyberfeed',
          title: 'New reply to your comment',
          body: 'Someone replied to your comment.',
          relatedId: commentRef.id,
          relatedType: 'comment',
          targetPath: '/feed',
        })
      }
    }
  }

  await notifyMentionedUsers(body, user.uid, postId)
}

export async function notifyPostShared(postId: string, recipientId: string) {
  await createNotification({
    recipientId,
    type: 'feed-post-shared',
    category: 'cyberfeed',
    title: 'Post shared with you',
    body: 'A CyberFeed post was shared with you.',
    relatedId: postId,
    relatedType: 'post',
    targetPath: '/feed',
  })
}

export async function updateComment(commentId: string, body: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to edit a comment.')

  const commentRef = doc(commentsCollection, commentId)
  const snapshot = await getDoc(commentRef)
  if (!snapshot.exists()) throw new Error('Comment not found.')

  const comment = snapshot.data() as Record<string, unknown>
  if (comment.authorUid !== user.uid) throw new Error('You can only edit your own comments.')

  await updateDoc(commentRef, { body, editedAt: serverTimestamp() })
}

export async function deleteComment(commentId: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to delete a comment.')

  const commentRef = doc(commentsCollection, commentId)
  const snapshot = await getDoc(commentRef)
  if (!snapshot.exists()) throw new Error('Comment not found.')

  const comment = snapshot.data() as Record<string, unknown>
  if (comment.authorUid !== user.uid) throw new Error('You can only delete your own comments.')

  await deleteDoc(commentRef)

  const postRef = doc(postsCollection, comment.postId as string)
  const postSnapshot = await getDoc(postRef)
  if (postSnapshot.exists()) {
    const post = postSnapshot.data() as Record<string, unknown>
    const commentCount = typeof post.commentCount === 'number' ? post.commentCount : 0
    await updateDoc(postRef, { commentCount: Math.max(0, commentCount - 1) })
  }
}

export async function getComments(postId: string) {
  const q = query(commentsCollection, where('postId', '==', postId), orderBy('createdAt', 'asc'))
  const snapshot = await getDocs(q)
  return snapshot.docs.map((docSnapshot) => toComment(docSnapshot.id, docSnapshot.data() as Record<string, unknown> | undefined)).filter((value): value is FeedComment => value !== null)
}
