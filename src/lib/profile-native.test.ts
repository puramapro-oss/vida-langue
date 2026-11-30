import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { profileNativeCode } from './profile-native'

describe('profileNativeCode', () => {
  it('reads the account native language and rejects anything else', () => {
    expect(profileNativeCode({ language_native: 'AR' })).toBe('ar')
    expect(profileNativeCode({ language_native: 'fr-FR' })).toBe('fr')
    expect(profileNativeCode({ language_native: 'xx' })).toBe('xx')
    expect(profileNativeCode(null)).toBe('fr')
    expect(profileNativeCode({ plan: 'free' })).toBe('fr')
  })

  it('keeps the mobile copy identical', () => {
    const web = readFileSync(new URL('./profile-native.ts', import.meta.url), 'utf8')
    const mobile = readFileSync(new URL('../../mobile/src/lib/profile-native.ts', import.meta.url), 'utf8')
    expect(mobile).toBe(web)
  })
})
