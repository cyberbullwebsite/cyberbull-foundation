export type ContactStatus = 'pending' | 'accepted' | 'declined' | 'blocked'
export type ContactRequestDirection = 'incoming' | 'outgoing'

export interface ContactEntry {
  id: string
  userId: string
  contactId: string
  contactName: string
  contactEmail: string
  createdAt: Date | null
}

export interface ContactRequest {
  id: string
  fromUid: string
  toUid: string
  message: string
  status: ContactStatus
  introSent: boolean
  createdAt: Date | null
  updatedAt: Date | null
}

export interface Conversation {
  id: string
  participantIds: string[]
  lastMessage: string
  lastMessageAt: Date | null
  updatedAt: Date | null
  unreadCount: number
  createdAt: Date | null
}

export interface Message {
  id: string
  conversationId: string
  senderUid: string
  body: string
  createdAt: Date | null
  editedAt: Date | null
  deletedForMe: boolean
  deletedForEveryone: boolean
  readAt: Date | null
}

export interface BlockedUser {
  id: string
  blockerUid: string
  blockedUid: string
  createdAt: Date | null
}
