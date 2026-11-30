import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Background } from '@/components/Background';
import { useAuth } from '@/components/AuthProvider';
import { Button, Card } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { fetchPhonetic, logSession, progressLabel, type PhoneticResult } from '@/lib/api';
import { beginSingleAttempt, mayStartSpeech, readableFailure, shouldRecordProgress, speakableText } from '@/lib/journey-contract';
import { loadPhoneticDraft, savePhoneticDraft } from '@/lib/journey-memory';
import { profileNativeCode } from '@/lib/profile-native';

const LANGUAGES = [
  { code: 'en', label: 'Anglais', voice: 'en-US' },
  { code: 'es', label: 'Espagnol', voice: 'es-ES' },
  { code: 'it', label: 'Italien', voice: 'it-IT' },
  { code: 'de', label: 'Allemand', voice: 'de-DE' },
  { code: 'pt', label: 'Portugais', voice: 'pt-BR' },
  { code: 'ja', label: 'Japonais', voice: 'ja-JP' },
];

export default function NatifInstinct() {
  const { profile, user, loading: authLoading } = useAuth();
  const [text, setText] = useState('');
  const [target, setTarget] = useState(LANGUAGES[0]);
  const [result, setResult] = useState<PhoneticResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progressNote, setProgressNote] = useState<string | null>(null);
  const [resumed, setResumed] = useState(false);
  const [ready, setReady] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const attemptRef = useRef(false);
  const aliveRef = useRef(true);

  useEffect(() => {
    if (authLoading) return;
    let cancel = false;
    loadPhoneticDraft(user?.id).then((draft) => {
      if (cancel) return;
      if (draft) {
        setText(draft.data.text);
        const language = LANGUAGES.find((item) => item.code === draft.data.target);
        if (language) setTarget(language);
        setResult(draft.data.result);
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
    savePhoneticDraft(user?.id, { text, target: target.code, result }).catch(() => {});
  }, [ready, text, target.code, result, user?.id]);

  useEffect(() => () => {
    aliveRef.current = false;
    abortRef.current?.abort();
    Speech.stop();
  }, []);

  function cancel() {
    attemptRef.current = false;
    abortRef.current?.abort();
    abortRef.current = null;
    Speech.stop();
    setLoading(false);
    setError(null);
  }

  async function decompose() {
    if (!ready || loading) return;
    if (!text.trim()) {
      setError('Tape une phrase à décomposer 🌱');
      return;
    }
    if (!beginSingleAttempt(attemptRef)) return;
    Speech.stop();
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    setLoading(true);
    try {
      const res = await fetchPhonetic(
        {
          phrase: text.trim(),
          nativeLanguage: profileNativeCode(profile),
          targetLanguage: target.code,
        },
        controller.signal
      );
      if (!shouldRecordProgress(abortRef.current === controller)) return;
      setResult(res);
      try {
        const saved = await logSession({
          mode: 'phonetic',
          duration_seconds: 60,
          language: target.code,
          words_learned: 1,
          signal: controller.signal,
        });
        if (!shouldRecordProgress(abortRef.current === controller)) return;
        setProgressNote(progressLabel(saved));
      } catch (saveError: unknown) {
        if (saveError instanceof Error && saveError.name === 'AbortError') return;
        if (abortRef.current !== controller) return;
        setProgressNote(progressLabel(null));
      }
    } catch (e: unknown) {
      if (e instanceof Error && e.name === 'AbortError') return;
      setError(readableFailure(e, 'Impossible de décomposer pour le moment. Réessaie.'));
    } finally {
      if (abortRef.current === controller) {
        attemptRef.current = false;
        setLoading(false);
      }
    }
  }

  function speak(content: string) {
    const clean = speakableText(content);
    if (!clean || !mayStartSpeech(aliveRef.current, true)) return;
    Haptics.selectionAsync().catch(() => {});
    Speech.stop();
    Speech.speak(clean, { language: target.voice, rate: 0.85 });
  }

  return (
    <Background>
      <SafeAreaView className="flex-1">
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100 }}
        >
          <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={() => router.back()} className="mt-4 mb-4 justify-center" style={{ minHeight: 44 }}>
            <Text className="text-emerald-300">← Retour</Text>
          </Pressable>

          <Text className="text-3xl font-bold text-emerald-50">
            🧬 Natif Instinct™
          </Text>
          <Text className="mt-2 text-emerald-200/70">
            Décompose une phrase en 3 couches phonétiques.
          </Text>
          {resumed ? (
            <Text className="mt-2 text-sm text-emerald-300">Reprise de l'exercice.</Text>
          ) : null}
          {progressNote ? (
            <Text className="mt-2 text-xs text-emerald-200/70">{progressNote}</Text>
          ) : null}

          <View className="mt-6">
            <Text className="mb-2 text-sm text-emerald-100/80">Langue cible</Text>
            <View className="flex-row flex-wrap gap-2">
              {LANGUAGES.map((lang) => {
                const active = lang.code === target.code;
                return (
                  <Pressable
                    key={lang.code}
                    onPress={() => {
                      setTarget(lang);
                      Haptics.selectionAsync().catch(() => {});
                    }}
                    testID={`lang-${lang.code}`}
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
                      {lang.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="mt-6">
            <Input
              label="Phrase en français"
              value={text}
              onChangeText={setText}
              placeholder="Bonjour, comment ça va ?"
              testID="natif-input"
              multiline
            />
          </View>

          {error ? (
            <Text className="mt-3 text-red-400" accessibilityLiveRegion="assertive">
              {error}
            </Text>
          ) : null}

          <View className="mt-5 gap-2">
            <Button
              testID="natif-decompose"
              title={loading ? 'Décomposition…' : 'Décomposer 🌱'}
              onPress={decompose}
              loading={loading}
            />
            {loading ? (
              <Button
                testID="natif-cancel"
                title="Annuler"
                variant="secondary"
                onPress={cancel}
              />
            ) : null}
          </View>

          {result?.layers?.length ? (
            <View className="mt-8 gap-4">
              <Text className="text-lg font-semibold text-emerald-50">
                3 couches phonétiques
              </Text>
              {result.layers.map((layer, i) => (
                <Card key={i}>
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs uppercase tracking-wide text-emerald-300">
                      Couche {i + 1} · {layer.graduation}
                    </Text>
                    <Pressable
                      onPress={() => speak(layer.original)}
                      accessibilityRole="button"
                      accessibilityLabel="Écouter"
                      className="items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3"
                      style={{ minHeight: 44 }}
                      testID={`natif-speak-${i}`}
                    >
                      <Text className="text-xs text-emerald-200">▶ Écouter</Text>
                    </Pressable>
                  </View>
                  <Text className="mt-3 text-base text-emerald-50" selectable>
                    {layer.phonetic_vida}
                  </Text>
                  <Text className="mt-2 text-sm text-emerald-100/70">
                    {layer.micro_translation}
                  </Text>
                </Card>
              ))}

              {result.word_breakdown?.length ? (
                <View>
                  <Text className="mt-4 text-lg font-semibold text-emerald-50">
                    Mot par mot
                  </Text>
                  <View className="mt-3 gap-2">
                    {result.word_breakdown.map((w, i) => (
                      <View
                        key={i}
                        className="rounded-2xl border border-white/[0.08] bg-white/[0.04] p-4"
                      >
                        <View className="flex-row items-center justify-between">
                          <Text className="text-base font-semibold text-emerald-100">
                            {w.word}
                          </Text>
                          <Pressable
                            onPress={() => speak(w.word)}
                            accessibilityRole="button"
                            accessibilityLabel="Écouter"
                            className="items-center justify-center"
                            style={{ minHeight: 44, minWidth: 44 }}
                          >
                            <Text className="text-xs text-emerald-300">▶</Text>
                          </Pressable>
                        </View>
                        <Text className="mt-1 text-sm text-emerald-200/80">
                          {w.phonetic}
                        </Text>
                        <Text className="mt-1 text-sm text-emerald-100/70">
                          → {w.meaning}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          ) : (
            !loading && (
              <View className="mt-12 items-center">
                <Text className="text-6xl">🌿</Text>
                <Text className="mt-3 text-center text-emerald-200/70">
                  Tape une phrase et appuie sur Décomposer pour démarrer.
                </Text>
              </View>
            )
          )}

          {loading ? (
            <View className="mt-8 items-center">
              <ActivityIndicator color="#34D399" />
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Background>
  );
}
