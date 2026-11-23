import { defaultLocale, locales, type Locale } from '@/i18n/config'
import { journeyStorageKey } from '@/lib/journey-contract'

export {
  confirmedSession,
  guidedElapsedSeconds,
  guidedPausedMs,
  guidedPlaybackRate,
  guidedStartKind,
  isProviderFailure,
  knownLanguage,
  playbackRate,
  PROVIDER_FAILURE_MARK,
  shouldRecordProgress,
  speakableText,
  speechLocale,
} from '@/lib/journey-contract'

/** Scripts whose learning text must stay right-to-left inside a left-to-right UI. */
export const RTL_LANGUAGE_CODES = ['ar', 'he', 'fa', 'ur'] as const

export const SESSION_MODES = [
  'neuroflow',
  'holotalk',
  'phonetic',
  'sleep',
  'hypno',
  'reality',
  'group',
  'spiritual',
] as const

export type SessionMode = (typeof SESSION_MODES)[number]

/** Mobile alias. Same phonetic session, not a second progress mode. */
export const SESSION_MODE_ALIASES: Record<string, SessionMode> = {
  'natif-instinct': 'phonetic',
}

/** Named mobile characters collapse onto the existing HoloTalk personas. */
export const HOLOTALK_PERSONA_ALIASES: Record<string, string> = {
  'maya-en': 'friend',
  'lucia-es': 'friend',
  'matteo-it': 'friend',
  'klaus-de': 'boss',
  'rafa-pt': 'friend',
  'yuki-ja': 'friend',
}

const KNOWN_PERSONAS = ['vendor', 'grandma', 'cop', 'friend', 'boss', 'flirt'] as const

export type JourneyKind = 'phonetic' | 'holotalk'

export interface JourneyDraft<T> {
  v: 1
  savedAt: string
  data: T
}

export interface PhoneticDraftData {
  phrase: string
  native: string
  target: string
  activeLayer: number
  result: unknown
}

export interface HoloMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface HoloDraftData {
  persona: string
  native: string
  target: string
  threads: Record<string, HoloMessage[]>
}

const MAX_DRAFT_CHARS = 20_000

function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value)
}

export function stripLocale(pathname: string): string {
  if (!pathname.startsWith('/')) return pathname || '/'
  const parts = pathname.split('/')
  if (parts.length > 1 && isLocale(parts[1] ?? '')) {
    const rest = `/${parts.slice(2).join('/')}`.replace(/\/+$/, '')
    return rest === '' ? '/' : rest
  }
  return pathname.replace(/\/+$/, '') || '/'
}

export function withLocale(locale: string, href: string): string {
  if (!href.startsWith('/') || href.startsWith('//')) return href
  const loc = isLocale(locale) ? locale : defaultLocale
  const bare = stripLocale(href)
  return bare === '/' ? `/${loc}` : `/${loc}${bare}`
}

export function isNavActive(pathname: string, href: string): boolean {
  const current = stripLocale(pathname)
  const target = stripLocale(href)
  if (target === '/dashboard') return current === '/dashboard'
  return current === target || current.startsWith(`${target}/`)
}

export function readingDirection(code: string | null | undefined): 'rtl' | 'ltr' {
  const base = (code ?? '').toLowerCase().split('-')[0] ?? ''
  return (RTL_LANGUAGE_CODES as readonly string[]).includes(base) ? 'rtl' : 'ltr'
}

export function formatJourneyStamp(locale: string, iso: string): string | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const loc = isLocale(locale) ? locale : defaultLocale
  return new Intl.DateTimeFormat(loc, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function formatJourneyCount(locale: string, value: number): string {
  const loc = isLocale(locale) ? locale : defaultLocale
  const safe = Number.isFinite(value) ? value : 0
  return new Intl.NumberFormat(loc).format(safe)
}

export function bearerToken(header: string | null | undefined): string | null {
  if (!header) return null
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim())
  return match?.[1] ?? null
}

export function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError'
}

export function accountLanguages(profile: unknown): { native: string | null; target: string | null } {
  if (!profile || typeof profile !== 'object') return { native: null, target: null }
  const record = profile as { language_native?: unknown; languages_learning?: unknown }
  const native = typeof record.language_native === 'string' ? record.language_native : null
  const learning = Array.isArray(record.languages_learning)
    ? record.languages_learning.find((item): item is string => typeof item === 'string') ?? null
    : null
  return { native, target: learning }
}

export function pickJourneyLanguages(input: {
  draftNative?: string | null
  draftTarget?: string | null
  accountNative?: string | null
  accountTarget?: string | null
  known: readonly string[]
  fallbackNative?: string
  fallbackTarget?: string
}): { native: string; target: string; fromAccount: boolean } {
  const known = new Set(input.known)
  const fallbackNative = input.fallbackNative ?? 'fr'
  const fallbackTarget = input.fallbackTarget ?? 'en'

  const choose = (draft: string | null | undefined, account: string | null | undefined, fallback: string) => {
    if (draft && known.has(draft)) return { value: draft, from: 'draft' as const }
    if (account && known.has(account)) return { value: account, from: 'account' as const }
    return { value: fallback, from: 'default' as const }
  }

  const native = choose(input.draftNative, input.accountNative, fallbackNative)
  const target = choose(input.draftTarget, input.accountTarget, fallbackTarget)
  const fromAccount = native.from !== 'draft' && target.from !== 'draft'
    && (native.from === 'account' || target.from === 'account')
  return { native: native.value, target: target.value, fromAccount }
}

function asRecord(body: unknown): Record<string, unknown> | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null
  return body as Record<string, unknown>
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function normalizePhoneticInput(body: unknown):
  | { phrase: string; targetLanguage: string; nativeLanguage: string }
  | { error: string } {
  const record = asRecord(body)
  if (!record) return { error: 'Phrase requise' }
  const phrase = asString(record.phrase) || asString(record.text)
  if (!phrase) return { error: 'Phrase requise' }
  if (phrase.length > 500) return { error: 'Phrase trop longue (max 500 caractères)' }
  const targetLanguage = (
    asString(record.targetLanguage)
    || asString(record.target_language)
    || 'en'
  ).slice(0, 10)
  const nativeLanguage = (
    asString(record.nativeLanguage)
    || asString(record.native_language)
    || asString(record.source_language)
    || 'fr'
  ).slice(0, 10)
  return { phrase, targetLanguage, nativeLanguage }
}

export function normalizeSessionLog(body: unknown):
  | { mode: SessionMode; language: string; duration_seconds: number; words_learned: number }
  | { error: string } {
  const record = asRecord(body)
  if (!record) return { error: 'Mode invalide' }
  const rawMode = asString(record.mode)
  const mode = SESSION_MODE_ALIASES[rawMode] ?? (SESSION_MODES as readonly string[]).find((item) => item === rawMode)
  if (!mode) return { error: 'Mode invalide' }

  let duration = Number.NaN
  if (typeof record.duration_seconds === 'number' && Number.isFinite(record.duration_seconds)) {
    duration = record.duration_seconds
  } else if (typeof record.duration_minutes === 'number' && Number.isFinite(record.duration_minutes)) {
    duration = record.duration_minutes * 60
  }
  const durationSeconds = Math.max(0, Math.min(7200, Math.floor(Number.isFinite(duration) ? duration : 0)))
  const wordsRaw = typeof record.words_learned === 'number' && Number.isFinite(record.words_learned)
    ? record.words_learned
    : 0
  const wordsLearned = Math.max(0, Math.min(500, Math.floor(wordsRaw)))
  const language = (asString(record.language) || 'en').slice(0, 10)
  return { mode, language, duration_seconds: durationSeconds, words_learned: wordsLearned }
}

export function normalizeHolotalkPersona(persona: string | null | undefined): string {
  const raw = (persona ?? '').trim()
  if (!raw) return 'friend'
  const alias = HOLOTALK_PERSONA_ALIASES[raw]
  if (alias) return alias
  return (KNOWN_PERSONAS as readonly string[]).includes(raw) ? raw : 'friend'
}

export function normalizeHolotalkLanguages(input: {
  targetLanguage?: string | null
  nativeLanguage?: string | null
  language?: string | null
}): { targetLanguage: string; nativeLanguage: string } {
  const targetLanguage = (input.targetLanguage?.trim() || input.language?.trim() || 'en').slice(0, 10)
  const nativeLanguage = (input.nativeLanguage?.trim() || 'fr').slice(0, 10)
  return { targetLanguage, nativeLanguage }
}

export function serializeDraft<T>(data: T, now = new Date()): string | null {
  const payload: JourneyDraft<T> = { v: 1, savedAt: now.toISOString(), data }
  const raw = JSON.stringify(payload)
  if (raw.length > MAX_DRAFT_CHARS) return null
  return raw
}

export function parseDraft<T>(raw: string | null | undefined, guard: (data: unknown) => data is T): JourneyDraft<T> | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<JourneyDraft<unknown>>
    if (parsed.v !== 1 || typeof parsed.savedAt !== 'string' || Number.isNaN(Date.parse(parsed.savedAt))) return null
    if (!guard(parsed.data)) return null
    return { v: 1, savedAt: parsed.savedAt, data: parsed.data }
  } catch {
    return null
  }
}

export function draftKey(userId: string | null | undefined, kind: JourneyKind): string {
  return journeyStorageKey(userId, kind)
}

type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function readDraft<T>(
  storage: DraftStorage | null | undefined,
  key: string,
  guard: (data: unknown) => data is T,
): JourneyDraft<T> | null {
  if (!storage) return null
  try {
    return parseDraft(storage.getItem(key), guard)
  } catch {
    return null
  }
}

export function writeDraft(storage: DraftStorage | null | undefined, key: string, raw: string | null): void {
  if (!storage) return
  try {
    if (!raw) storage.removeItem(key)
    else storage.setItem(key, raw)
  } catch {
    // Private mode or a full quota must not block the exercise.
  }
}

export function isPhoneticDraftData(data: unknown): data is PhoneticDraftData {
  if (!data || typeof data !== 'object') return false
  const record = data as Partial<PhoneticDraftData>
  return typeof record.phrase === 'string'
    && record.phrase.length <= 500
    && typeof record.native === 'string'
    && record.native.length <= 10
    && typeof record.target === 'string'
    && record.target.length <= 10
    && typeof record.activeLayer === 'number'
    && record.activeLayer >= 0
    && record.activeLayer <= 2
    && (record.result === null || (typeof record.result === 'object' && record.result !== null))
}

export function isHoloDraftData(data: unknown): data is HoloDraftData {
  if (!data || typeof data !== 'object') return false
  const record = data as Partial<HoloDraftData>
  if (typeof record.persona !== 'string' || record.persona.length > 40) return false
  if (typeof record.native !== 'string' || typeof record.target !== 'string') return false
  if (!record.threads || typeof record.threads !== 'object') return false
  const threads = record.threads
  const personaIds = Object.keys(threads)
  if (personaIds.length > 12) return false
  return personaIds.every((id) => {
    const messages = threads[id]
    if (!Array.isArray(messages) || messages.length > 40) return false
    return messages.every((message) => (
      !!message
      && (message.role === 'user' || message.role === 'assistant')
      && typeof message.content === 'string'
      && message.content.length <= 4000
    ))
  })
}
