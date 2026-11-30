import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  confirmedSession,
  acceptGuidedPreparation,
  guidedScoreMode,
  acceptVoiceTranscript,
  beginSingleAttempt,
  mayStartSpeech,
  guidedElapsedSeconds,
  guidedPausedMs,
  guidedPlaybackRate,
  guidedStartKind,
  isProviderFailure,
  playbackRate,
  shouldRecordProgress,
  knownLanguage,
  boundedNotice,
  readableFailure,
  speakableText,
  speechLocale,
  voiceCaptureOutcome,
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

  it('speaks only real phase text, in the chosen language, at an optional rate', () => {
    expect(speakableText('  Bonjour  ')).toBe('Bonjour')
    expect(speakableText('   ')).toBeNull()
    expect(speakableText(null)).toBeNull()
    expect(speakableText('\n\n[VEDA a perdu le souffle]')).toBeNull()
    expect(voiceCaptureOutcome('aborted')).toBe('stopped')
    expect(voiceCaptureOutcome('not-allowed')).toBe('denied')
    expect(voiceCaptureOutcome('audio-capture')).toBe('denied')
    expect(voiceCaptureOutcome('no-speech')).toBe('missed')
    expect(voiceCaptureOutcome(undefined)).toBe('missed')
    expect(boundedNotice('Non authentifié', 'fallback')).toBe('Non authentifié')
    expect(boundedNotice('Failed to fetch', 'fallback')).toBe('fallback')
    expect(boundedNotice('<html>', 'fallback')).toBe('fallback')
    expect(readableFailure(new Error('Failed to fetch'), 'Connexion perdue.')).toBe('Connexion perdue.')
    expect(readableFailure(new Error('VEDA n\'a pas pu préparer cette phase.'), 'fallback'))
      .toBe('VEDA n\'a pas pu préparer cette phase.')
    expect(speechLocale('ES')).toBe('es-ES')
    expect(speechLocale('fr-FR')).toBe('fr-FR')
    expect(speechLocale('xx')).toBe('en-US')
    expect(speechLocale(null)).toBe('en-US')
    expect(playbackRate()).toBe(0.95)
    expect(playbackRate(0.82)).toBe(0.82)
    expect(playbackRate(0.78)).toBe(0.78)
    expect(playbackRate(0.92)).toBe(0.92)
    expect(playbackRate(4)).toBe(1.2)
    expect(playbackRate(Number.NaN)).toBe(0.95)
    expect(guidedPlaybackRate('sleep')).toBe(0.78)
    expect(guidedPlaybackRate('group')).toBe(0.95)
    expect(guidedPlaybackRate(undefined)).toBe(0.95)
    expect(knownLanguage(['fr', 'en'], 'fr')).toBe('fr')
    expect(knownLanguage(['fr', 'en'], 'de')).toBeNull()
    expect(knownLanguage(['fr'], '')).toBeNull()
    expect(guidedStartKind(true, false)).toBe('resume')
    expect(guidedStartKind(false, false)).toBe('fresh')
    expect(guidedStartKind(true, true)).toBe('fresh')
    expect(guidedElapsedSeconds(1_000, 1_400, 90)).toBe(1)
    expect(guidedElapsedSeconds(null, 5_000, 90)).toBe(90)
    expect(guidedElapsedSeconds(null, 5_000, 0)).toBe(1)
    expect(guidedElapsedSeconds(0, 9_000_000, 30)).toBe(7200)
    expect(guidedElapsedSeconds(5_000, 4_000, 30)).toBe(1)
    expect(guidedPausedMs(0, null, 5_000)).toBe(0)
    expect(guidedPausedMs(1_000, 4_000, 6_500)).toBe(3_500)
    expect(guidedPausedMs(Number.NaN, 100, 50)).toBe(0)
    expect(guidedElapsedSeconds(0, 10_000, 30, 8_000)).toBe(2)
    expect(guidedElapsedSeconds(0, 10_000, 30, 20_000)).toBe(1)
    expect(guidedElapsedSeconds(0, 10_000, 30, Number.NaN)).toBe(10)
    expect(acceptGuidedPreparation(1, 1)).toBe(true)
    expect(acceptGuidedPreparation(1, 2)).toBe(false)
    expect(acceptGuidedPreparation(0, 0)).toBe(false)
    expect(acceptGuidedPreparation(1.5, 1.5)).toBe(false)
    expect(mayStartSpeech(true, true)).toBe(true)
    expect(mayStartSpeech(false, true)).toBe(false)
    expect(mayStartSpeech(true, false)).toBe(false)
    expect(guidedScoreMode('neuroflow', 'neuroflow')).toBe('neuroflow')
    expect(guidedScoreMode('neuroflow', 'sleep')).toBeNull()
    expect(guidedScoreMode('', 'sleep')).toBeNull()
    expect(guidedScoreMode(null, 'sleep')).toBeNull()
    expect(acceptVoiceTranscript(3, 3)).toBe(true)
    expect(acceptVoiceTranscript(3, 4)).toBe(false)
    expect(acceptVoiceTranscript(0, 0)).toBe(false)
    const attempt = { current: false }
    expect(beginSingleAttempt(attempt)).toBe(true)
    expect(beginSingleAttempt(attempt)).toBe(false)
    attempt.current = false
    expect(beginSingleAttempt(attempt)).toBe(true)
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
