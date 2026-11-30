/** Pure journey contracts shared by the web app and the Expo client. */
export const PROVIDER_FAILURE_MARK = '[VEDA a perdu le souffle'

export const DRAFT_CHUNK_CHARS = 1800

export type StoredJourneyKind = 'phonetic' | 'holotalk'

export function journeyStorageKey(
  userId: string | null | undefined,
  kind: StoredJourneyKind,
): string {
  const owner = userId && /^[A-Za-z0-9_-]{1,80}$/.test(userId) ? userId : 'anon'
  return `veda-journey:v1:${owner}:${kind}`
}

/** A displayed score is confirmed only when the session row id came back. */
export function confirmedSession(body: unknown): { sessionId: string; xp: number } | null {
  if (!body || typeof body !== 'object') return null
  const record = body as { ok?: unknown; session_id?: unknown; xp_earned?: unknown }
  if (record.ok !== true) return null
  if (typeof record.session_id !== 'string' || record.session_id.length === 0) return null
  if (typeof record.xp_earned !== 'number' || !Number.isFinite(record.xp_earned)) return null
  return { sessionId: record.session_id, xp: record.xp_earned }
}

export function isProviderFailure(text: string | null | undefined): boolean {
  return typeof text === 'string' && text.includes(PROVIDER_FAILURE_MARK)
}

/**
 * One exercise writes one session. A cancelled attempt, an empty reply,
 * or a provider failure mark does not.
 * Omit `text` when the exercise result is not a transcript.
 */
export function shouldRecordProgress(attemptCurrent: boolean, text?: string | null): boolean {
  if (!attemptCurrent) return false
  if (typeof text !== 'string') return true
  return text.trim().length > 0 && !isProviderFailure(text)
}

export function secureStoreKey(logical: string): string {
  const cleaned = logical.replace(/[^A-Za-z0-9._-]/g, '_')
  return cleaned.slice(0, 120) || 'veda-journey'
}

export function splitStoredDraft(raw: string, size = DRAFT_CHUNK_CHARS): string[] {
  const chunk = Math.max(1, Math.floor(size))
  if (raw.length === 0) return ['']
  const parts: string[] = []
  for (let index = 0; index < raw.length; index += chunk) {
    parts.push(raw.slice(index, index + chunk))
  }
  return parts
}

export function joinStoredDraft(parts: readonly string[]): string {
  return parts.join('')
}

export interface ChunkStore {
  getItem(key: string): Promise<string | null> | string | null
  setItem(key: string, value: string): Promise<void> | void
  removeItem(key: string): Promise<void> | void
}

export async function writeChunked(
  store: ChunkStore,
  logicalKey: string,
  raw: string | null,
): Promise<void> {
  const base = secureStoreKey(logicalKey)
  const previousRaw = await store.getItem(`${base}.n`)
  const previousCount = typeof previousRaw === 'string' && /^\d+$/.test(previousRaw)
    ? Number(previousRaw)
    : 0
  if (raw == null) {
    for (let index = 0; index < previousCount; index += 1) {
      await store.removeItem(`${base}.${index}`)
    }
    if (previousCount > 0) await store.removeItem(`${base}.n`)
    return
  }
  const parts = splitStoredDraft(raw)
  for (let index = 0; index < parts.length; index += 1) {
    await store.setItem(`${base}.${index}`, parts[index] ?? '')
  }
  for (let index = parts.length; index < previousCount; index += 1) {
    await store.removeItem(`${base}.${index}`)
  }
  await store.setItem(`${base}.n`, String(parts.length))
}

export async function readChunked(store: ChunkStore, logicalKey: string): Promise<string | null> {
  const base = secureStoreKey(logicalKey)
  const countRaw = await store.getItem(`${base}.n`)
  const count = typeof countRaw === 'string' && /^\d+$/.test(countRaw) ? Number(countRaw) : 0
  if (count <= 0) return null
  const parts: string[] = []
  for (let index = 0; index < count; index += 1) {
    const part = await store.getItem(`${base}.${index}`)
    if (typeof part !== 'string') return null
    parts.push(part)
  }
  return joinStoredDraft(parts)
}

const SPEECH_LOCALES: Record<string, string> = {
  en: 'en-US', es: 'es-ES', it: 'it-IT', de: 'de-DE', pt: 'pt-PT',
  ja: 'ja-JP', zh: 'zh-CN', ko: 'ko-KR', ar: 'ar-SA', ru: 'ru-RU',
  hi: 'hi-IN', tr: 'tr-TR', nl: 'nl-NL', pl: 'pl-PL', sv: 'sv-SE', fr: 'fr-FR',
}

/** Pages that pass `ttsRate`. Absent means the shared default. */
const GUIDED_TTS_RATES: Record<string, number> = {
  neuroflow: 0.92,
  sleep: 0.78,
  hypno: 0.82,
  spiritual: 0.85,
}

export function speechLocale(code: string | null | undefined): string {
  const base = (code ?? '').trim().toLowerCase().split('-')[0] ?? ''
  return SPEECH_LOCALES[base] ?? 'en-US'
}

export function playbackRate(rate?: number): number {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return 0.95
  return Math.min(1.2, Math.max(0.6, rate))
}

export function guidedPlaybackRate(mode: string | null | undefined): number {
  if (!mode) return playbackRate()
  return playbackRate(GUIDED_TTS_RATES[mode])
}

/** Text that may be spoken and shown. Empty copy and a provider failure are not. */
export function knownLanguage(codes: readonly string[], code: string | null | undefined): string | null {
  if (typeof code !== 'string' || code.length === 0) return null
  return codes.includes(code) ? code : null
}

export function speakableText(text: string | null | undefined): string | null {
  if (typeof text !== 'string') return null
  const trimmed = text.trim()
  if (!trimmed || isProviderFailure(trimmed)) return null
  return trimmed
}

const MAX_SESSION_SECONDS = 7200

/** Closed pauses plus the pause still open. A bad clock adds nothing. */
export function guidedPausedMs(
  accumulatedMs: number,
  pauseBeganMs: number | null,
  nowMs: number,
): number {
  const base = Number.isFinite(accumulatedMs) && accumulatedMs > 0 ? accumulatedMs : 0
  if (pauseBeganMs == null || !Number.isFinite(pauseBeganMs) || !Number.isFinite(nowMs)) return base
  if (nowMs <= pauseBeganMs) return base
  return base + (nowMs - pauseBeganMs)
}

/** Confirmed guided time. Pauses are removed. One second minimum, never past the cap. */
export function guidedElapsedSeconds(
  startedAtMs: number | null,
  nowMs: number,
  fallbackSeconds: number,
  pausedMs = 0,
): number {
  const cap = (value: number) => Math.max(1, Math.min(MAX_SESSION_SECONDS, Math.floor(value)))
  const fallback = Number.isFinite(fallbackSeconds) ? fallbackSeconds : 1
  const paused = Number.isFinite(pausedMs) && pausedMs > 0 ? pausedMs : 0
  if (startedAtMs == null || !Number.isFinite(startedAtMs) || !Number.isFinite(nowMs)) {
    return cap(fallback)
  }
  return cap((nowMs - startedAtMs - paused) / 1000)
}

/** A guided preparation replaces the screen only while its request is still the latest. */
export function acceptGuidedPreparation(requestId: number, currentId: number): boolean {
  return Number.isInteger(requestId) && requestId > 0 && requestId === currentId
}

/** Speech starts only while this screen still owns the request. */
export function mayStartSpeech(screenAlive: boolean, requestCurrent: boolean): boolean {
  return screenAlive === true && requestCurrent === true
}

/** A late dictation result is kept only for the capture the screen still accepts. */
export function acceptVoiceTranscript(resultGeneration: number, activeGeneration: number): boolean {
  return acceptGuidedPreparation(resultGeneration, activeGeneration)
}

/** The first caller owns the attempt. A second caller, while it stays open, does not. */
export function beginSingleAttempt(open: { current: boolean }): boolean {
  if (open.current === true) return false
  open.current = true
  return true
}

/** A finished guided run is scored as the mode that was prepared, never the screen now showing. */
export function guidedScoreMode(
  preparedMode: string | null | undefined,
  visibleMode: string | null | undefined,
): string | null {
  if (typeof preparedMode !== 'string' || preparedMode.length === 0) return null
  if (preparedMode !== visibleMode) return null
  return preparedMode
}

/** Pause keeps the delivered phase. A saved run, or one with no phase, starts over. */
export function guidedStartKind(delivered: boolean, saved: boolean): 'resume' | 'fresh' {
  if (saved || !delivered) return 'fresh'
  return 'resume'
}

export type VoiceCaptureOutcome = 'stopped' | 'denied' | 'missed'

/** A deliberate stop stays silent. A blocked microphone is not a missed phrase. */
export function voiceCaptureOutcome(code: string | null | undefined): VoiceCaptureOutcome {
  const value = (code ?? '').trim().toLowerCase()
  if (value === 'aborted') return 'stopped'
  if (value === 'not-allowed' || value === 'service-not-allowed' || value === 'audio-capture') {
    return 'denied'
  }
  return 'missed'
}

/** Short product copy only. Network and markup from the engine stay off the screen. */
export function boundedNotice(text: unknown, fallback: string): string {
  if (typeof text !== 'string') return fallback
  const message = text.trim()
  if (!message || message.length > 180 || /[<>]/.test(message) || message.includes('\n')) return fallback
  if (/^(failed to fetch|networkerror|network request failed|load failed)/i.test(message)) return fallback
  return message
}

export function readableFailure(error: unknown, fallback: string): string {
  if (!(error instanceof Error) || error.name === 'AbortError') return fallback
  return boundedNotice(error.message, fallback)
}
