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
