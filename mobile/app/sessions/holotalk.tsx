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
import { readHoloThread, writeHoloThread } from '@/lib/journey-memory';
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

type Message = { role: 'user' | 'assistant'; content: string };

export default function Holotalk() {
  const { profile } = useAuth();
  const [persona, setPersona] = useState<Persona>(PERSONAS[0]);
  const [messages, setMessages] = useState<Message[]>(() => readHoloThread(PERSONAS[0].id) ?? []);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  function remember(next: Message[], personaId = persona.id) {
    writeHoloThread(personaId, next);
    setMessages(next);
  }

  async function send() {
    const trimmed = input.trim();
    if (!trimmed || busy) return;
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
        throw new Error(`HTTP ${res.status}`);
      }

      const text = await res.text();
      const reply = text.trim().length > 0 ? text : '…';
      remember([...optimistic, { role: 'assistant', content: reply }]);

      Speech.stop();
      Speech.speak(reply, { language: persona.voice, rate: 0.92 });
    } catch (e: unknown) {
      if (e instanceof Error && e.name === 'AbortError') return;
      const msg = e instanceof Error ? e.message : 'Erreur';
      remember(optimistic);
      setError(`Impossible de répondre pour le moment 🌿 (${msg})`);
    } finally {
      if (abortRef.current === controller) setBusy(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }

  function cancel() {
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
            <Pressable onPress={() => router.back()} className="mb-3">
              <Text className="text-emerald-300">← Retour</Text>
            </Pressable>
            <Text className="text-2xl font-bold text-emerald-50">🎭 Holotalk</Text>
            <Text className="text-emerald-200/70 text-sm">
              {persona.emoji} {persona.name} · {persona.description}
            </Text>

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
                      writeHoloThread(persona.id, messages);
                      setPersona(p);
                      setMessages(readHoloThread(p.id) ?? []);
                      setError(null);
                      Speech.stop();
                      Haptics.selectionAsync().catch(() => {});
                    }}
                    testID={`holotalk-persona-${p.id}`}
                    className={`rounded-full border px-4 py-2 ${active ? 'border-emerald-400 bg-emerald-500/20' : 'border-white/10 bg-white/5'}`}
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
