export type FeedPostVisibility = 'public' | 'school-only' | 'private' | 'community'
export type FeedPostKind = 'text' | 'image' | 'video' | 'mixed'

export interface FeedMediaItem {
  id: string
  postId: string
  ownerUid: string
  type: 'image' | 'video'
  url: string
  storagePath: string
  mimeType: string
  size: number
  createdAt: Date | null
  sortOrder: number
}

export interface FeedPost {
  id: string
  authorUid: string
  authorName: string
  authorAvatar: string
  body: string
  caption: string
  visibility: FeedPostVisibility
  kind: FeedPostKind
  communityId: string
  communityName: string
  profileUid: string
  createdAt: Date | null
  editedAt: Date | null
  mediaIds: string[]
  media: FeedMediaItem[]
  likeCount: number
  commentCount: number
  likedByMe: boolean
}

export interface FeedComment {
  id: string
  postId: string
  parentId: string | null
  authorUid: string
  authorName: string
  authorAvatar: string
  body: string
  createdAt: Date | null
  editedAt: Date | null
}
