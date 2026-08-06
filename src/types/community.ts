export type CommunityVisibility = 'public' | 'private' | 'school-only'
export type CommunityCategory =
  | 'study'
  | 'social'
  | 'clubs'
  | 'sports'
  | 'arts'
  | 'events'
  | 'gaming'
  | 'wellbeing'
  | 'misc'

export type CommunityRole = 'owner' | 'moderator' | 'member'
export type CommunityJoinRequestStatus = 'pending' | 'approved' | 'rejected'

export interface CommunityMember {
  uid: string
  role: CommunityRole
  joinedAt: Date | null
}

export interface Community {
  id: string
  name: string
  slug: string
  description: string
  rules: string[]
  category: CommunityCategory
  visibility: CommunityVisibility
  school: string
  bannerImage: string
  avatarImage: string
  icon: string
  ownerId: string
  createdAt: Date | null
  updatedAt: Date | null
  memberCount: number
  isFeatured: boolean
  tags: string[]
}

export interface CommunityMembership {
  communityId: string
  role: CommunityRole
  joinedAt: Date | null
}

export interface CommunityJoinRequest {
  id: string
  communityId: string
  uid: string
  displayName: string
  message: string
  status: CommunityJoinRequestStatus
  createdAt: Date | null
  reviewedAt: Date | null
  reviewedBy: string
}

export interface CommunityBan {
  id: string
  communityId: string
  uid: string
  reason: string
  createdAt: Date | null
  bannedBy: string
}

export interface CommunityFilters {
  search?: string
  category?: CommunityCategory | 'all'
  visibility?: CommunityVisibility | 'all'
  school?: string
}
