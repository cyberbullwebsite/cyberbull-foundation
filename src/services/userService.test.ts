import { describe, expect, it, vi } from 'vitest'

vi.mock('@/config/firebase', () => ({
  db: {},
}))

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => ({})),
  doc: vi.fn(() => ({})),
  getDoc: vi.fn(),
  serverTimestamp: vi.fn(() => new Date()),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
}))

import { toProfile } from '@/services/userService'

describe('userService.toProfile', () => {
  it('maps partial firestore payload to safe auth profile', () => {
    const profile = toProfile('uid-1', {
      firstName: 'Sam',
      lastName: 'Taylor',
      role: 'student',
      school: 'demo.school',
      accountStatus: 'active',
    })

    expect(profile?.uid).toBe('uid-1')
    expect(profile?.firstName).toBe('Sam')
    expect(profile?.email).toBe('')
    expect(profile?.theme).toBe('light')
  })
})
