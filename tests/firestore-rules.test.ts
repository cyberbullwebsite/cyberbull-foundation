import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

describe('firestore security rules coverage', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules')
  const rules = readFileSync(rulesPath, 'utf8')

  it('contains user settings protections', () => {
    expect(rules).toContain('match /userSettings/{uid}')
    expect(rules).toContain('request.auth.uid == uid')
  })

  it('contains moderation collection rules', () => {
    expect(rules).toContain('match /reports/{reportId}')
    expect(rules).toContain('match /moderationLogs/{logId}')
    expect(rules).toContain('match /communityMutes/{muteId}')
  })

  it('enforces community and post visibility checks on reads', () => {
    expect(rules).toContain('function canViewCommunity(communityId)')
    expect(rules).toContain('allow read: if signedIn() && canViewCommunity(communityId);')
    expect(rules).toContain('function canViewPost(postId)')
    expect(rules).toContain('allow read: if signedIn() && canViewPost(postId);')
    expect(rules).toContain("allow read: if signedIn() && canViewPost(resource.data.postId);")
  })

  it('locks conversation and message updates to safe fields', () => {
    expect(rules).toContain('function validConversationUpdate()')
    expect(rules).toContain('allow update: if isConversationParticipant() && validConversationUpdate();')
    expect(rules).toContain('allow delete: if false;')
    expect(rules).toContain('function validMessageUpdate()')
    expect(rules).toContain('&& validMessageUpdate();')
  })

  it('restricts request workflow updates to valid review/response transitions', () => {
    expect(rules).toContain('function validSchoolRequestReviewUpdate()')
    expect(rules).toContain('function validCommunityJoinReviewUpdate()')
    expect(rules).toContain('function validContactRequestResponseUpdate()')
    expect(rules).toContain('function validReportReviewUpdate()')
    expect(rules).toContain('allow update: if signedIn() && isAdminOrOwner() && validSchoolRequestReviewUpdate();')
    expect(rules).toContain('&& validCommunityJoinReviewUpdate();')
    expect(rules).toContain('&& validContactRequestResponseUpdate();')
    expect(rules).toContain('&& validReportReviewUpdate();')
  })

  it('allows self user record deletion for account lifecycle', () => {
    expect(rules).toContain("allow delete: if signedIn() && (request.auth.uid == uid || isOwner());")
  })
})
