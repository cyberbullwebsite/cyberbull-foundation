import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

describe('storage security rules coverage', () => {
  const rulesPath = path.resolve(process.cwd(), 'storage.rules')
  const rules = readFileSync(rulesPath, 'utf8')

  it('limits post media access to object reads only', () => {
    expect(rules).toContain('match /posts/{postId}/{userId}/{fileName}')
    expect(rules).toContain('allow get: if request.auth != null;')
    expect(rules).toContain('allow list: if false;')
  })

  it('denies catch-all storage reads and writes', () => {
    expect(rules).toContain('match /{allPaths=**}')
    expect(rules).toContain('allow read: if false;')
    expect(rules).toContain('allow write: if false;')
  })
})
