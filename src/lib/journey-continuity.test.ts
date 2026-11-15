import { describe, expect, it } from 'vitest'
import {
  accountLanguages,
  bearerToken,
  draftKey,
  formatJourneyCount,
  formatJourneyStamp,
  isAbortError,
  isHoloDraftData,
  isNavActive,
  isPhoneticDraftData,
  normalizeHolotalkLanguages,
  normalizeHolotalkPersona,
  normalizePhoneticInput,
  normalizeSessionLog,
  parseDraft,
  pickJourneyLanguages,
  readingDirection,
  serializeDraft,
  stripLocale,
  withLocale,
  writeDraft,
} from './journey-continuity'

const KNOWN = ['fr', 'en', 'ar', 'es']

describe('locale navigation', () => {
  it('keeps the active locale on internal journey links', () => {
    expect(withLocale('ar', '/dashboard/sessions')).toBe('/ar/dashboard/sessions')
    expect(withLocale('ar', '/ar/dashboard/sessions')).toBe('/ar/dashboard/sessions')
    expect(withLocale('nope', '/dashboard')).toBe('/fr/dashboard')
    expect(withLocale('en', '//evil.example')).toBe('//evil.example')
  })

  it('highlights the sessions tab inside a prefixed route', () => {
    expect(stripLocale('/ar/dashboard/sessions/natif-instinct')).toBe('/dashboard/sessions/natif-instinct')
    expect(isNavActive('/ar/dashboard/sessions/holotalk', '/dashboard/sessions')).toBe(true)
    expect(isNavActive('/ar/dashboard/sessions', '/dashboard')).toBe(false)
    expect(isNavActive('/fr/dashboard', '/dashboard')).toBe(true)
  })
})

describe('reading direction, dates and numbers', () => {
  it('marks Arabic, Hebrew, Persian and Urdu as rtl', () => {
    expect(readingDirection('ar')).toBe('rtl')
    expect(readingDirection('ar-SA')).toBe('rtl')
    expect(readingDirection('he')).toBe('rtl')
    expect(readingDirection('fa')).toBe('rtl')
    expect(readingDirection('ur')).toBe('rtl')
    expect(readingDirection('fr')).toBe('ltr')
    expect(readingDirection(null)).toBe('ltr')
  })

  it('formats a resume stamp in the UI locale and ignores an invalid date', () => {
    const stamp = formatJourneyStamp('en', '2026-11-15T15:04:00.000Z')
    expect(stamp).toBeTruthy()
    expect(stamp).not.toMatch(/novembre/i)
    expect(formatJourneyStamp('fr', 'not-a-date')).toBeNull()
    expect(formatJourneyCount('en', 1500)).toBe('1,500')
    expect(formatJourneyCount('fr', 1500)).not.toBe('1,500')
    expect(formatJourneyCount('ar', Number.NaN)).toBe('0')
  })
})

describe('account languages and drafts', () => {
  it('prefers a saved draft over the account and the account over the default', () => {
    expect(pickJourneyLanguages({
      draftNative: 'ar',
      draftTarget: 'en',
      accountNative: 'fr',
      accountTarget: 'es',
      known: KNOWN,
    })).toEqual({ native: 'ar', target: 'en', fromAccount: false })

    expect(pickJourneyLanguages({
      accountNative: 'ar',
      accountTarget: 'es',
      known: KNOWN,
    })).toEqual({ native: 'ar', target: 'es', fromAccount: true })

    expect(pickJourneyLanguages({
      accountNative: 'xx',
      known: KNOWN,
    })).toEqual({ native: 'fr', target: 'en', fromAccount: false })
  })

  it('reads account language fields without inventing a profile', () => {
    expect(accountLanguages({ language_native: 'ar', languages_learning: ['es', 'en'] }))
      .toEqual({ native: 'ar', target: 'es' })
    expect(accountLanguages(null)).toEqual({ native: null, target: null })
  })

  it('round-trips a draft and drops corrupt or oversized payloads', () => {
    const raw = serializeDraft({ phrase: 'Did you eat?', native: 'fr', target: 'en', activeLayer: 0, result: null })
    const parsed = parseDraft(raw, isPhoneticDraftData)
    expect(parsed?.data.phrase).toBe('Did you eat?')
    expect(parseDraft('{', isPhoneticDraftData)).toBeNull()
    expect(parseDraft(JSON.stringify({ v: 1, savedAt: 'nope', data: {} }), isPhoneticDraftData)).toBeNull()
    expect(serializeDraft({ blob: 'x'.repeat(21_000) })).toBeNull()
    expect(draftKey('user_1', 'phonetic')).toBe('veda-journey:v1:user_1:phonetic')
    expect(draftKey('../etc', 'holotalk')).toBe('veda-journey:v1:anon:holotalk')
  })

  it('keeps writing when storage throws', () => {
    const storage = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
      removeItem: () => { throw new Error('blocked') },
    }
    expect(() => writeDraft(storage, 'k', '{}')).not.toThrow()
  })

  it('rejects a holo draft that is not a short transcript', () => {
    expect(isHoloDraftData({
      persona: 'friend',
      native: 'fr',
      target: 'en',
      threads: { friend: [{ role: 'user', content: 'hi' }] },
    })).toBe(true)
    expect(isHoloDraftData({
      persona: 'friend',
      native: 'fr',
      target: 'en',
      threads: { friend: [{ role: 'system', content: 'hi' }] },
    })).toBe(false)
  })
})

describe('journey contracts', () => {
  it('accepts the mobile phonetic body on the same route', () => {
    expect(normalizePhoneticInput({
      text: 'Bonjour',
      source_language: 'fr',
      target_language: 'es',
    })).toEqual({ phrase: 'Bonjour', targetLanguage: 'es', nativeLanguage: 'fr' })
    expect(normalizePhoneticInput({ phrase: '  ' })).toEqual({ error: 'Phrase requise' })
    expect(normalizePhoneticInput({ phrase: 'a'.repeat(501) })).toEqual({
      error: 'Phrase trop longue (max 500 caractères)',
    })
  })

  it('maps the mobile session log onto the existing session row', () => {
    expect(normalizeSessionLog({
      mode: 'natif-instinct',
      language: 'es',
      duration_minutes: 12,
    })).toEqual({ mode: 'phonetic', language: 'es', duration_seconds: 720, words_learned: 0 })
    expect(normalizeSessionLog({ mode: 'wallet' })).toEqual({ error: 'Mode invalide' })
    const capped = normalizeSessionLog({ mode: 'holotalk', duration_seconds: 9000 })
    expect(capped).toMatchObject({ mode: 'holotalk', duration_seconds: 7200 })
  })

  it('keeps mobile character ids on the existing personas and language', () => {
    expect(normalizeHolotalkPersona('lucia-es')).toBe('friend')
    expect(normalizeHolotalkPersona('klaus-de')).toBe('boss')
    expect(normalizeHolotalkPersona('stranger')).toBe('friend')
    expect(normalizeHolotalkLanguages({ language: 'es' })).toEqual({
      targetLanguage: 'es',
      nativeLanguage: 'fr',
    })
  })

  it('reads a bearer token and recognises a cancelled request', () => {
    expect(bearerToken('Bearer abc.def')).toBe('abc.def')
    expect(bearerToken('Basic abc')).toBeNull()
    const cancelled = new Error('The operation was aborted')
    cancelled.name = 'AbortError'
    expect(isAbortError(cancelled)).toBe(true)
    expect(isAbortError(new Error('offline'))).toBe(false)
  })
})
