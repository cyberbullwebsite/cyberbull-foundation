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
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore'
import { auth, db } from '@/config/firebase'
import { asDate } from '@/lib/firebaseDate'
import type { ModerationActionLog, ModerationReport, ReportStatus, ReportTargetType } from '@/types/moderation'

const reportsCollection = collection(db, 'reports')
const moderationLogsCollection = collection(db, 'moderationLogs')
const communityMembersCollection = collection(db, 'communityMembers')
const postPinsCollection = collection(db, 'postPins')
const mutesCollection = collection(db, 'communityMutes')

function toReport(id: string, data: Record<string, unknown> | undefined): ModerationReport | null {
  if (!data) return null
  return {
    id,
    targetType: typeof data.targetType === 'string' ? (data.targetType as ReportTargetType) : 'post',
    targetId: typeof data.targetId === 'string' ? data.targetId : '',
    reporterUid: typeof data.reporterUid === 'string' ? data.reporterUid : '',
    communityId: typeof data.communityId === 'string' ? data.communityId : '',
    reason: typeof data.reason === 'string' ? data.reason : '',
    details: typeof data.details === 'string' ? data.details : '',
    status: typeof data.status === 'string' ? (data.status as ReportStatus) : 'open',
    createdAt: asDate(data.createdAt),
    reviewedAt: asDate(data.reviewedAt),
    reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : '',
    resolution: typeof data.resolution === 'string' ? data.resolution : '',
  }
}

function toLog(id: string, data: Record<string, unknown> | undefined): ModerationActionLog | null {
  if (!data) return null
  return {
    id,
    communityId: typeof data.communityId === 'string' ? data.communityId : '',
    actorUid: typeof data.actorUid === 'string' ? data.actorUid : '',
    action: typeof data.action === 'string' ? data.action : '',
    targetUid: typeof data.targetUid === 'string' ? data.targetUid : '',
    targetPostId: typeof data.targetPostId === 'string' ? data.targetPostId : '',
    details: typeof data.details === 'string' ? data.details : '',
    createdAt: asDate(data.createdAt),
  }
}

async function addModerationLog(input: { communityId: string; action: string; targetUid?: string; targetPostId?: string; details?: string }) {
  const actorUid = auth.currentUser?.uid ?? ''
  if (!actorUid) return

  await addDoc(moderationLogsCollection, {
    communityId: input.communityId,
    actorUid,
    action: input.action,
    targetUid: input.targetUid ?? '',
    targetPostId: input.targetPostId ?? '',
    details: input.details ?? '',
    createdAt: serverTimestamp(),
  })
}

export async function submitReport(input: { targetType: ReportTargetType; targetId: string; communityId: string; reason: string; details?: string }) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to submit reports.')

  const ref = await addDoc(reportsCollection, {
    targetType: input.targetType,
    targetId: input.targetId,
    reporterUid: user.uid,
    communityId: input.communityId,
    reason: input.reason,
    details: input.details ?? '',
    status: 'open',
    createdAt: serverTimestamp(),
    reviewedAt: null,
    reviewedBy: '',
    resolution: '',
  })

  return ref.id
}

export async function updateReportStatus(reportId: string, status: ReportStatus, resolution: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Authentication required to review reports.')

  await updateDoc(doc(reportsCollection, reportId), {
    status,
    resolution,
    reviewedAt: serverTimestamp(),
    reviewedBy: user.uid,
  })
}

export function subscribeCommunityReports(communityId: string, onData: (reports: ModerationReport[]) => void): Unsubscribe {
  const q = query(reportsCollection, where('communityId', '==', communityId), orderBy('createdAt', 'desc'), limit(100))
  return onSnapshot(q, (snapshot) => {
    const reports = snapshot.docs
      .map((entry) => toReport(entry.id, entry.data() as Record<string, unknown> | undefined))
      .filter((entry): entry is ModerationReport => entry !== null)
    onData(reports)
  })
}

export function subscribeModerationLogs(communityId: string, onData: (logs: ModerationActionLog[]) => void): Unsubscribe {
  const q = query(moderationLogsCollection, where('communityId', '==', communityId), orderBy('createdAt', 'desc'), limit(100))
  return onSnapshot(q, (snapshot) => {
    const logs = snapshot.docs
      .map((entry) => toLog(entry.id, entry.data() as Record<string, unknown> | undefined))
      .filter((entry): entry is ModerationActionLog => entry !== null)
    onData(logs)
  })
}

export async function muteMember(communityId: string, uid: string, minutes: number, reason: string) {
  const until = new Date(Date.now() + Math.max(1, minutes) * 60_000)
  await setDoc(doc(mutesCollection, `${communityId}:${uid}`), {
    communityId,
    uid,
    mutedUntil: until,
    reason,
    createdAt: serverTimestamp(),
    mutedBy: auth.currentUser?.uid ?? '',
  })
  await addModerationLog({ communityId, action: 'mute-member', targetUid: uid, details: reason })
}

export async function unmuteMember(communityId: string, uid: string) {
  await updateDoc(doc(mutesCollection, `${communityId}:${uid}`), {
    mutedUntil: null,
  })
  await addModerationLog({ communityId, action: 'unmute-member', targetUid: uid })
}

export async function isMemberMuted(communityId: string, uid: string) {
  const snapshot = await getDoc(doc(mutesCollection, `${communityId}:${uid}`))
  if (!snapshot.exists()) return false
  const payload = snapshot.data() as Record<string, unknown>
  const mutedUntil = asDate(payload.mutedUntil)
  return Boolean(mutedUntil && mutedUntil.getTime() > Date.now())
}

export async function pinPost(communityId: string, postId: string) {
  await setDoc(doc(postPinsCollection, `${communityId}:${postId}`), {
    communityId,
    postId,
    pinnedBy: auth.currentUser?.uid ?? '',
    createdAt: serverTimestamp(),
  })
  await addModerationLog({ communityId, action: 'pin-post', targetPostId: postId })
}

export async function unpinPost(communityId: string, postId: string) {
  await updateDoc(doc(postPinsCollection, `${communityId}:${postId}`), {
    removedAt: serverTimestamp(),
    removedBy: auth.currentUser?.uid ?? '',
  })
  await addModerationLog({ communityId, action: 'unpin-post', targetPostId: postId })
}

export async function getPinnedPostIds(communityId: string) {
  const snapshot = await getDocs(query(postPinsCollection, where('communityId', '==', communityId), limit(10)))
  return snapshot.docs
    .filter((entry) => !entry.data().removedAt)
    .map((entry) => String(entry.data().postId ?? ''))
    .filter(Boolean)
}

export async function promoteModerator(communityId: string, uid: string) {
  await updateDoc(doc(communityMembersCollection, `${communityId}:${uid}`), { role: 'moderator' })
  await addModerationLog({ communityId, action: 'promote-moderator', targetUid: uid })
}
