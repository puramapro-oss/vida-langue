import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';
import { Background } from '@/components/Background';
import { useAuth } from '@/components/AuthProvider';
import { Card } from '@/components/ui/Button';
import { API_URL } from '@/lib/constants';
import { logSession, progressLabel } from '@/lib/api';
import { beginSingleAttempt, mayStartSpeech, readableFailure, shouldRecordProgress } from '@/lib/journey-contract';
import { loadHoloDraft, saveHoloDraft, type HoloMessage } from '@/lib/journey-memory';
import { profileNativeCode } from '@/lib/profile-native';
import { supabase } from '@/lib/supabase';

type Persona = {
  id: string;
  name: string;
  emoji: string;
  language: string;
  voice: string;
  description: string;
};

const PERSONAS: Persona[] = [
  {
    id: 'maya-en',
    name: 'Maya',
    emoji: '🇺🇸',
    language: 'en',
    voice: 'en-US',
    description: 'New York · 28 ans · journaliste, parle vite et chaleureux',
  },
  {
    id: 'lucia-es',
    name: 'Lucía',
    emoji: '🇪🇸',
    language: 'es',
    voice: 'es-ES',
    description: 'Séville · 32 ans · prof d\'art, accent andalou doux',
  },
  {
    id: 'matteo-it',
    name: 'Matteo',
    emoji: '🇮🇹',
    language: 'it',
    voice: 'it-IT',
    description: 'Rome · 35 ans · architecte, gestes et énergie',
  },
  {
    id: 'klaus-de',
    name: 'Klaus',
    emoji: '🇩🇪',
    language: 'de',
    voice: 'de-DE',
    description: 'Berlin · 41 ans · ingénieur précis et bienveillant',
  },
  {
    id: 'rafa-pt',
    name: 'Rafa',
    emoji: '🇧🇷',
    language: 'pt',
    voice: 'pt-BR',
    description: 'Rio · 26 ans · musicien, accent carioca',
  },
  {
    id: 'yuki-ja',
    name: 'Yuki',
    emoji: '🇯🇵',
    language: 'ja',
    voice: 'ja-JP',
    description: 'Tokyo · 30 ans · designer, parle calmement',
  },
];

type Message = HoloMessage;

export default function Holotalk() {
  const { profile, user, loading: authLoading } = useAuth();
  const [persona, setPersona] = useState<Persona>(PERSONAS[0]);
  const [threads, setThreads] = useState<Record<string, Message[]>>({});
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progressNote, setProgressNote] = useState<string | null>(null);
  const [resumed, setResumed] = useState(false);
  const [ready, setReady] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const abortRef = useRef<AbortController | null>(null);
  const attemptRef = useRef(false);
  const aliveRef = useRef(true);
  const messages = threads[persona.id] ?? [];

  useEffect(() => {
    if (authLoading) return;
    let cancel = false;
    loadHoloDraft(user?.id).then((draft) => {
      if (cancel) return;
      if (draft) {
        const known = PERSONAS.find((item) => item.id === draft.data.persona);
        if (known) setPersona(known);
        setThreads(draft.data.threads);
        setResumed(true);
      }
      setReady(true);
    }).catch(() => {
      if (!cancel) setReady(true);
    });
    return () => {
      cancel = true;
    };
  }, [authLoading, user?.id]);

  useEffect(() => {
    if (!ready) return;
    saveHoloDraft(user?.id, { persona: persona.id, threads }).catch(() => {});
  }, [ready, persona.id, threads, user?.id]);

  useEffect(() => () => {
    aliveRef.current = false;
    abortRef.current?.abort();
    Speech.stop();
  }, []);

  function remember(next: Message[], personaId = persona.id) {
    setThreads((prev) => ({ ...prev, [personaId]: next }));
  }

  async function send() {
    const trimmed = input.trim();
    if (!trimmed || busy || !ready) return;
    if (!beginSingleAttempt(attemptRef)) return;
    Speech.stop();
    setInput('');
    setError(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    const userMsg: Message = { role: 'user', content: trimmed };
    const optimistic = [...messages.filter((message) => message.content.trim()), userMsg];
    remember(optimistic);
    setBusy(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      const res = await fetch(`${API_URL}/holotalk`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        signal: controller.signal,
        body: JSON.stringify({
          persona: persona.id,
          targetLanguage: persona.language,
          nativeLanguage: profileNativeCode(profile),
          language: persona.language,
          messages: optimistic,
        }),
      });

      if (!res.ok) {
        const failure = await res.text();
        let message = `Erreur ${res.status}`;
        try {
          const parsed = JSON.parse(failure) as { error?: unknown };
          if (typeof parsed.error === 'string' && parsed.error.trim()) message = parsed.error;
        } catch {
          if (failure.trim()) message = failure.trim();
        }
        throw new Error(message);
      }

      const text = await res.text();
      if (!shouldRecordProgress(abortRef.current === controller, text)) {
        if (abortRef.current === controller) {
          remember(optimistic);
          setError('Impossible de répondre pour le moment 🌿');
        }
        return;
      }
      if (!mayStartSpeech(aliveRef.current, abortRef.current === controller)) return;
      remember([...optimistic, { role: 'assistant', content: text }]);
      Speech.stop();
      Speech.speak(text, { language: persona.voice, rate: 0.92 });
      try {
        const saved = await logSession({
          mode: 'holotalk',
          language: persona.language,
          duration_seconds: 30,
          signal: controller.signal,
        });
        if (!shouldRecordProgress(abortRef.current === controller, text)) return;
        setProgressNote(progressLabel(saved));
      } catch (saveError: unknown) {
        if (saveError instanceof Error && saveError.name === 'AbortError') return;
        if (abortRef.current !== controller) return;
        setProgressNote(progressLabel(null));
      }
    } catch (e: unknown) {
      if (e instanceof Error && e.name === 'AbortError') return;
      remember(optimistic);
      setError(readableFailure(e, 'Impossible de répondre pour le moment. Réessaie.'));
    } finally {
      if (abortRef.current === controller) {
        attemptRef.current = false;
        setBusy(false);
      }
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }

  function cancel() {
    attemptRef.current = false;
    abortRef.current?.abort();
    abortRef.current = null;
    Speech.stop();
    setBusy(false);
  }

  return (
    <Background>
      <SafeAreaView className="flex-1">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <View className="px-5 pt-4">
            <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={() => router.back()} className="mb-3 justify-center" style={{ minHeight: 44 }}>
              <Text className="text-emerald-300">← Retour</Text>
            </Pressable>
            <Text className="text-2xl font-bold text-emerald-50">🎭 Holotalk</Text>
            <Text className="text-emerald-200/70 text-sm">
              {persona.emoji} {persona.name} · {persona.description}
            </Text>
            {resumed ? (
              <Text className="mt-1 text-xs text-emerald-300">Reprise de l'exercice.</Text>
            ) : null}
            {progressNote ? (
              <Text className="mt-1 text-xs text-emerald-200/70">{progressNote}</Text>
            ) : null}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-3"
              contentContainerStyle={{ gap: 8 }}
            >
              {PERSONAS.map((p) => {
                const active = p.id === persona.id;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => {
                      if (busy) cancel();
                      setPersona(p);
                      setError(null);
                      setProgressNote(null);
                      Speech.stop();
                      Haptics.selectionAsync().catch(() => {});
                    }}
                    testID={`holotalk-persona-${p.id}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    className={`items-center justify-center rounded-full border px-4 ${active ? 'border-emerald-400 bg-emerald-500/20' : 'border-white/10 bg-white/5'}`}
                    style={{ minHeight: 44 }}
                  >
                    <Text
                      className={
                        active ? 'text-emerald-100' : 'text-emerald-200/70'
                      }
                    >
                      {p.emoji} {p.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <ScrollView
            ref={scrollRef}
            className="flex-1 px-5"
            contentContainerStyle={{ paddingTop: 16, paddingBottom: 24 }}
          >
            {messages.map((m, i) => (
              <View
                key={i}
                className={`mb-3 ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <View
                  className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                    m.role === 'user'
                      ? 'bg-emerald-500/30 border border-emerald-400/40'
                      : 'bg-white/[0.06] border border-white/[0.08]'
                  }`}
                >
                  <Text className="text-emerald-50">{m.content}</Text>
                </View>
              </View>
            ))}
          </ScrollView>

          <View className="px-5 pb-6 pt-2">
            <Card className="flex-row items-end gap-2 p-2">
              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder={`Écris en ${persona.language}…`}
                placeholderTextColor="rgba(167,243,208,0.4)"
                className="flex-1 px-3 py-3 text-emerald-50"
                style={{ minHeight: 44 }}
                multiline
                testID="holotalk-input"
                onSubmitEditing={send}
              />
              {error ? (
                <Text className="px-2 pb-2 text-xs text-red-300" accessibilityLiveRegion="assertive">
                  {error}
                </Text>
              ) : null}
              <Pressable
                onPress={busy ? cancel : send}
                disabled={!busy && !input.trim()}
                accessibilityLabel={busy ? 'Annuler' : 'Envoyer'}
                testID="holotalk-send"
                className={`h-11 w-11 items-center justify-center rounded-full ${busy || !input.trim() ? 'bg-emerald-500/30' : 'bg-emerald-500'}`}
              >
                <Text className="text-lg text-[#0A0A0F]">{busy ? '×' : '↑'}</Text>
              </Pressable>
            </Card>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Background>
  );
}
