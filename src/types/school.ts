export type SchoolStatus = 'pending' | 'approved' | 'rejected'
export type SchoolVisibility = 'public' | 'private' | 'school-only'

export interface SchoolRegistrationRequest {
  id: string
  schoolName: string
  city: string
  country: string
  website: string
  schoolEmailDomain: string
  requesterEmail: string
  requesterUid: string
  message: string
  status: SchoolStatus
  submittedAt: Date | null
  reviewedAt: Date | null
  reviewedBy: string
  ownerNotes: string
}

export interface School {
  id: string
  name: string
  slug: string
  city: string
  country: string
  website: string
  schoolEmailDomain: string
  description: string
  colors: {
    primary: string
    secondary: string
  }
  logo: string
  banner: string
  ownerId: string
  createdAt: Date | null
  updatedAt: Date | null
  memberCount: number
  communityCount: number
  visibility: SchoolVisibility
  isActive: boolean
  ownerNotes: string
}
