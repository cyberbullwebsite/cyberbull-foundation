export type AppearancePreference = 'light' | 'dark' | 'system'

export interface UserSettings {
  uid: string
  privacy: {
    profileVisibility: 'everyone' | 'school-only' | 'contacts-only'
    discoverableByEmail: boolean
    discoverableByName: boolean
  }
  notifications: {
    email: boolean
    push: boolean
    inApp: boolean
  }
  appearance: {
    theme: AppearancePreference
    reducedMotion: boolean
    highContrast: boolean
  }
  accessibility: {
    fontScale: number
    keyboardMode: boolean
    screenReaderHints: boolean
  }
  storage: {
    mediaAutoDeleteDays: number
  }
  connectedSchools: string[]
  sessions: {
    lastSecurityReviewAt: Date | null
  }
  updatedAt: Date | null
}
