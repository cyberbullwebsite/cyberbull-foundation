export type NotificationCategory = 'school' | 'communities' | 'cyberfeed' | 'contacts' | 'messages' | 'profiles'

export type NotificationType =
  | 'school-request-approved'
  | 'school-request-rejected'
  | 'community-join-approved'
  | 'community-join-rejected'
  | 'community-invite'
  | 'community-removed'
  | 'community-announcement'
  | 'feed-post-liked'
  | 'feed-commented'
  | 'feed-comment-replied'
  | 'feed-mentioned'
  | 'feed-post-shared'
  | 'contact-request-received'
  | 'contact-request-accepted'
  | 'contact-request-declined'
  | 'message-intro-received'
  | 'message-private-received'
  | 'profile-viewed'

export type NotificationRelatedType = 'school' | 'community' | 'post' | 'comment' | 'profile' | 'conversation' | 'contact-request'

export interface NotificationItem {
  id: string
  recipientId: string
  actorId: string
  type: NotificationType
  category: NotificationCategory
  title: string
  body: string
  relatedId: string
  relatedType: NotificationRelatedType
  targetPath: string
  createdAt: Date | null
  read: boolean
  deleted: boolean
}

export interface NotificationSettings {
  uid: string
  communities: boolean
  cyberfeed: boolean
  contacts: boolean
  messages: boolean
  school: boolean
  profiles: boolean
  updatedAt: Date | null
}

export interface CreateNotificationInput {
  recipientId: string
  actorId?: string
  type: NotificationType
  category: NotificationCategory
  title: string
  body: string
  relatedId: string
  relatedType: NotificationRelatedType
  targetPath: string
}

export interface NotificationPage {
  notifications: NotificationItem[]
  nextCursor: string | null
  hasMore: boolean
}
