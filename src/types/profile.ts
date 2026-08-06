export type ProfileVisibility = 'everyone' | 'school-only' | 'contacts-only'
export type ContactRequestPermission = 'everyone' | 'same-school' | 'nobody'
export type IntroMessagePermission = 'everyone' | 'same-school' | 'nobody'

export interface UserProfile {
  uid: string
  username: string
  usernameLower: string
  displayName: string
  school: string
  yearClass: string
  bio: string
  profilePicture: string
  interests: string[]
  joinedAt: Date | null
  updatedAt: Date | null
}

export interface ProfileSettings {
  uid: string
  profileVisibility: ProfileVisibility
  contactRequestPermission: ContactRequestPermission
  introMessagePermission: IntroMessagePermission
  updatedAt: Date | null
}

export interface UserInterest {
  id: string
  uid: string
  tag: string
  tagLower: string
  createdAt: Date | null
}

export interface ProfileRelationship {
  isSelf: boolean
  isContact: boolean
  incomingRequestPending: boolean
  outgoingRequestPending: boolean
  isBlockedByMe: boolean
  hasBlockedMe: boolean
  canSendContactRequest: boolean
  canSendIntroMessage: boolean
}

export interface PublicProfileView {
  profile: UserProfile
  settings: ProfileSettings
  relationship: ProfileRelationship
  canView: boolean
}

export interface StudentSearchFilters {
  sameSchoolOnly: boolean
  communityId: string
  yearClass: string
}

export interface StudentSearchInput {
  term: string
  filters: StudentSearchFilters
  pageSize: number
  cursor?: string
}

export interface StudentSearchResult {
  uid: string
  username: string
  displayName: string
  school: string
  yearClass: string
  profilePicture: string
  interests: string[]
  mutualContacts: number
}

export interface StudentSearchPage {
  results: StudentSearchResult[]
  nextCursor: string | null
  hasMore: boolean
}
