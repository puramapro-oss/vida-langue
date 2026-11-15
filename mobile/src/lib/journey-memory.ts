import type { PhoneticResult } from './api';

export type HoloMessage = { role: 'user' | 'assistant'; content: string };

type PhoneticMemory = {
  text: string;
  target: string;
  result: PhoneticResult | null;
};

let phonetic: PhoneticMemory | null = null;
const holoThreads = new Map<string, HoloMessage[]>();

export function readPhoneticDraft(): PhoneticMemory | null {
  return phonetic;
}

export function writePhoneticDraft(next: PhoneticMemory | null): void {
  phonetic = next;
}

export function readHoloThread(personaId: string): HoloMessage[] | null {
  return holoThreads.get(personaId) ?? null;
}

export function writeHoloThread(personaId: string, messages: HoloMessage[]): void {
  if (messages.length === 0) holoThreads.delete(personaId);
  else holoThreads.set(personaId, messages);
}
