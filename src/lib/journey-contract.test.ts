import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  confirmedSession,
  isProviderFailure,
  shouldRecordProgress,
  joinStoredDraft,
  journeyStorageKey,
  readChunked,
  splitStoredDraft,
  writeChunked,
  type ChunkStore,
} from './journey-contract'
import { draftKey, withLocale } from './journey-continuity'

describe('confirmed session write', () => {
  it('accepts only a finite score tied to a session id', () => {
    expect(confirmedSession({ ok: true, session_id: 'row-1', xp_earned: 10 }))
      .toEqual({ sessionId: 'row-1', xp: 10 })
    expect(confirmedSession({ ok: true, session_id: 'row-0', xp_earned: 0 }))
      .toEqual({ sessionId: 'row-0', xp: 0 })
    expect(confirmedSession({ ok: true, session_id: 'row-1' })).toBeNull()
    expect(confirmedSession({ ok: false, session_id: 'row-1', xp_earned: 10 })).toBeNull()
    expect(confirmedSession({ ok: true, session_id: '', xp_earned: 10 })).toBeNull()
    expect(confirmedSession({ ok: true, session_id: 'row-1', xp_earned: Number.NaN })).toBeNull()
  })

  it('recognises a provider failure embedded in a stream', () => {
    expect(isProviderFailure('\n\n[VEDA a perdu le souffle]')).toBe(true)
    expect(isProviderFailure('Bonjour')).toBe(false)
    expect(isProviderFailure('')).toBe(false)
  })

  it('records one current attempt and skips cancel, empty text, and provider failure', () => {
    expect(shouldRecordProgress(true)).toBe(true)
    expect(shouldRecordProgress(false)).toBe(false)
    expect(shouldRecordProgress(true, 'Bonjour')).toBe(true)
    expect(shouldRecordProgress(true, '  ')).toBe(false)
    expect(shouldRecordProgress(true, '\n\n[VEDA a perdu le souffle]')).toBe(false)
    expect(shouldRecordProgress(false, 'Bonjour')).toBe(false)
  })
})

describe('mobile draft storage', () => {
  it('keeps the same key as the web draft and survives chunk boundaries', async () => {
    expect(journeyStorageKey('user_1', 'phonetic')).toBe(draftKey('user_1', 'phonetic'))
    expect(withLocale('ar', '/dashboard/sessions/natif-instinct'))
      .toBe('/ar/dashboard/sessions/natif-instinct')
    expect(withLocale('de', '/dashboard/sessions/holotalk'))
      .toBe('/de/dashboard/sessions/holotalk')

    const memory = new Map<string, string>()
    const store: ChunkStore = {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => { memory.set(key, value) },
      removeItem: (key) => { memory.delete(key) },
    }
    const raw = 'é'.repeat(4000)
    expect(splitStoredDraft(raw).length).toBeGreaterThan(1)
    expect(joinStoredDraft(splitStoredDraft(raw))).toBe(raw)
    await writeChunked(store, journeyStorageKey('user_1', 'holotalk'), raw)
    expect(await readChunked(store, journeyStorageKey('user_1', 'holotalk'))).toBe(raw)
    await writeChunked(store, journeyStorageKey('user_1', 'holotalk'), 'court')
    expect(await readChunked(store, journeyStorageKey('user_1', 'holotalk'))).toBe('court')
    await writeChunked(store, journeyStorageKey('user_1', 'holotalk'), null)
    expect(await readChunked(store, journeyStorageKey('user_1', 'holotalk'))).toBeNull()
  })

  it('keeps the mobile copy identical', () => {
    const web = readFileSync(new URL('./journey-contract.ts', import.meta.url), 'utf8')
    const mobile = readFileSync(new URL('../../mobile/src/lib/journey-contract.ts', import.meta.url), 'utf8')
    expect(mobile).toBe(web)
  })
})
