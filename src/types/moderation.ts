export type ReportTargetType = 'post' | 'user' | 'community'
export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'rejected'

export interface ModerationReport {
  id: string
  targetType: ReportTargetType
  targetId: string
  reporterUid: string
  communityId: string
  reason: string
  details: string
  status: ReportStatus
  createdAt: Date | null
  reviewedAt: Date | null
  reviewedBy: string
  resolution: string
}

export interface ModerationActionLog {
  id: string
  communityId: string
  actorUid: string
  action: string
  targetUid: string
  targetPostId: string
  details: string
  createdAt: Date | null
}
