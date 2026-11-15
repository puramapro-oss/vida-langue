import { API_URL } from './constants';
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
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Erreur ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function apiGet<T = unknown>(path: string): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(`${API_URL}${path}`, { headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Erreur ${res.status}`);
  }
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
}): Promise<{ ok: boolean; xp_earned?: number }> {
  const mode = input.mode === 'natif-instinct' ? 'phonetic' : input.mode;
  return apiPost('/sessions', {
    mode,
    language: input.language,
    duration_seconds:
      input.duration_seconds ??
      Math.round((input.duration_minutes ?? 0) * 60),
    words_learned: input.words_learned ?? 0,
  });
}

export async function fetchGuidedSession(input: {
  mode: string;
  language: string;
  topic?: string;
}): Promise<{ phases: { title: string; text: string; duration: number }[] }> {
  return apiPost('/sessions/guided', input);
}
