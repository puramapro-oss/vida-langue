import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { PhoneticResult } from './api';
import {
  journeyStorageKey,
  readChunked,
  writeChunked,
  type ChunkStore,
} from './journey-contract';

export type HoloMessage = { role: 'user' | 'assistant'; content: string };

export type PhoneticMemory = {
  text: string;
  target: string;
  result: PhoneticResult | null;
};

export type HoloMemory = {
  persona: string;
  threads: Record<string, HoloMessage[]>;
};

type Stored<T> = { savedAt: string; data: T };

function chunkStore(): ChunkStore {
  if (Platform.OS === 'web') {
    return {
      getItem: (key) => {
        try {
          return typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(key);
        } catch {
          return null;
        }
      },
      setItem: (key, value) => {
        try {
          if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, value);
        } catch {
          // A full quota must not block the exercise.
        }
      },
      removeItem: (key) => {
        try {
          if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
        } catch {
          // Ignore a blocked store.
        }
      },
    };
  }
  return {
    getItem: (key) => SecureStore.getItemAsync(key),
    setItem: (key, value) => SecureStore.setItemAsync(key, value),
    removeItem: (key) => SecureStore.deleteItemAsync(key),
  };
}

function pack(data: unknown): string {
  return JSON.stringify({ v: 1, savedAt: new Date().toISOString(), data });
}

function unpack<T>(raw: string | null, guard: (data: unknown) => data is T): Stored<T> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { v?: unknown; savedAt?: unknown; data?: unknown };
    if (parsed.v !== 1 || typeof parsed.savedAt !== 'string' || Number.isNaN(Date.parse(parsed.savedAt))) {
      return null;
    }
    if (!guard(parsed.data)) return null;
    return { savedAt: parsed.savedAt, data: parsed.data };
  } catch {
    return null;
  }
}

function isMessage(value: unknown): value is HoloMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as HoloMessage;
  return (message.role === 'user' || message.role === 'assistant')
    && typeof message.content === 'string'
    && message.content.length <= 4000;
}

function isPhonetic(data: unknown): data is PhoneticMemory {
  if (!data || typeof data !== 'object') return false;
  const record = data as PhoneticMemory;
  return typeof record.text === 'string'
    && record.text.length <= 500
    && typeof record.target === 'string'
    && record.target.length <= 10
    && (record.result === null || (typeof record.result === 'object' && record.result !== null));
}

function isHolo(data: unknown): data is HoloMemory {
  if (!data || typeof data !== 'object') return false;
  const record = data as HoloMemory;
  if (typeof record.persona !== 'string' || record.persona.length > 40) return false;
  if (!record.threads || typeof record.threads !== 'object') return false;
  return Object.values(record.threads).every((list) => Array.isArray(list) && list.every(isMessage));
}

export async function loadPhoneticDraft(userId: string | null | undefined): Promise<Stored<PhoneticMemory> | null> {
  const raw = await readChunked(chunkStore(), journeyStorageKey(userId, 'phonetic'));
  return unpack(raw, isPhonetic);
}

export async function savePhoneticDraft(
  userId: string | null | undefined,
  next: PhoneticMemory | null,
): Promise<void> {
  const key = journeyStorageKey(userId, 'phonetic');
  const raw = next && (next.text || next.result) ? pack(next) : null;
  await writeChunked(chunkStore(), key, raw);
}

export async function loadHoloDraft(userId: string | null | undefined): Promise<Stored<HoloMemory> | null> {
  const raw = await readChunked(chunkStore(), journeyStorageKey(userId, 'holotalk'));
  return unpack(raw, isHolo);
}

export async function saveHoloDraft(
  userId: string | null | undefined,
  next: HoloMemory | null,
): Promise<void> {
  const key = journeyStorageKey(userId, 'holotalk');
  const hasText = !!next && Object.values(next.threads).some((list) => list.length > 0);
  await writeChunked(chunkStore(), key, hasText && next ? pack(next) : null);
}
