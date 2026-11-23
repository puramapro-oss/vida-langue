import { API_URL } from './constants';
import { confirmedSession } from './journey-contract';
import { supabase } from './supabase';

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token
    ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json' };
}

export async function apiPost<T = unknown>(
  path: string,
  body: unknown,
  signal?: AbortSignal
): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) throw new Error(await errorMessage(res));
  return (await res.json()) as T;
}

async function errorMessage(res: Response): Promise<string> {
  const text = await res.text();
  try {
    const parsed = JSON.parse(text) as { error?: unknown };
    if (typeof parsed.error === 'string' && parsed.error.trim()) return parsed.error;
  } catch {
    // The provider sent a plain-text failure.
  }
  return text.trim() || `Erreur ${res.status}`;
}

export function progressLabel(saved: { xp: number } | null): string {
  if (!saved) return 'La progression sera synchronisée dès que le réseau revient.';
  return `Progression enregistrée · +${saved.xp} XP`;
}

export async function apiGet<T = unknown>(path: string): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(`${API_URL}${path}`, { headers });
  if (!res.ok) throw new Error(await errorMessage(res));
  return (await res.json()) as T;
}

export type PhoneticResult = {
  source_phrase?: string;
  layers: {
    original: string;
    phonetic_vida: string;
    micro_translation: string;
    graduation: string;
  }[];
  word_breakdown: { word: string; meaning: string; phonetic: string }[];
  cultural_note?: string;
};

export async function fetchPhonetic(
  input: {
    phrase?: string;
    text?: string;
    targetLanguage?: string;
    nativeLanguage?: string;
    source_language?: string;
    target_language?: string;
  },
  signal?: AbortSignal
): Promise<PhoneticResult> {
  return apiPost<PhoneticResult>(
    '/phonetic',
    {
      phrase: input.phrase ?? input.text,
      targetLanguage: input.targetLanguage ?? input.target_language,
      nativeLanguage: input.nativeLanguage ?? input.source_language ?? 'fr',
    },
    signal
  );
}

export async function logSession(input: {
  mode: string;
  language: string;
  duration_seconds?: number;
  duration_minutes?: number;
  words_learned?: number;
  signal?: AbortSignal;
}): Promise<{ sessionId: string; xp: number }> {
  const mode = input.mode === 'natif-instinct' ? 'phonetic' : input.mode;
  const payload = await apiPost<unknown>('/sessions', {
    mode,
    language: input.language,
    duration_seconds:
      input.duration_seconds ??
      Math.round((input.duration_minutes ?? 0) * 60),
    words_learned: input.words_learned ?? 0,
  }, input.signal);
  const saved = confirmedSession(payload);
  if (!saved) throw new Error('progression non confirmée');
  return saved;
}

export async function fetchGuidedSession(
  input: {
    mode: string;
    language: string;
    nativeLanguage?: string;
    step?: number;
    topic?: string;
  },
  signal?: AbortSignal,
): Promise<{ text: string; mode: string; step: number }> {
  return apiPost('/sessions/guided', input, signal);
}
