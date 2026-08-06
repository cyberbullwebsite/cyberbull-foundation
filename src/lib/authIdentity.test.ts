import { describe, expect, it } from 'vitest'
import { buildCyberBullEmail, generateCyberBullUsername, isLikelyDomain } from '@/lib/authIdentity'

describe('authIdentity helpers', () => {
  it('builds normalized cyberbull email identity', () => {
    expect(buildCyberBullEmail(' J.Doe ', 'Campus-Example.NL ')).toBe('j.doe@campus-example.nl')
  })

  it('generates username from name parts', () => {
    expect(generateCyberBullUsername('Alice', 'Johnson')).toBe('johnsonal')
  })

  it('validates likely domains', () => {
    expect(isLikelyDomain('school.nl')).toBe(true)
    expect(isLikelyDomain('invalid')).toBe(false)
  })
})
