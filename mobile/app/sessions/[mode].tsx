import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Speech from 'expo-speech';
import * as Haptics from 'expo-haptics';
import { Background } from '@/components/Background';
import { useAuth } from '@/components/AuthProvider';
import { Button, Card } from '@/components/ui/Button';
import { SESSION_MODES } from '@/lib/constants';
import { fetchGuidedSession, logSession, progressLabel } from '@/lib/api';
import { profileNativeCode } from '@/lib/profile-native';

type Phase = { title: string; text: string; duration: number };

function learningCode(profile: unknown): string {
  if (!profile || typeof profile !== 'object') return 'en';
  const list = (profile as { languages_learning?: unknown }).languages_learning;
  const first = Array.isArray(list) ? list.find((item) => typeof item === 'string') : null;
  if (typeof first !== 'string') return 'en';
  const code = first.trim().toLowerCase().slice(0, 2);
  return /^[a-z]{2}$/.test(code) ? code : 'en';
}

export default function GuidedSessionScreen() {
  const { mode } = useLocalSearchParams<{ mode: string }>();
  const { profile } = useAuth();
  const config = SESSION_MODES.find((m) => m.slug === mode);
  const target = learningCode(profile);
  const native = profileNativeCode(profile);

  const [phases, setPhases] = useState<Phase[]>([]);
  const [currentPhase, setCurrentPhase] = useState(0);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [progressNote, setProgressNote] = useState<string | null>(null);
  const progressPosted = useRef(false);

  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  useEffect(() => {
    if (!running || phases.length === 0) return;
    if (secondsLeft <= 0) {
      if (currentPhase < phases.length - 1) {
        const next = currentPhase + 1;
        setCurrentPhase(next);
        setSecondsLeft(phases[next].duration);
        Speech.stop();
        Speech.speak(phases[next].text, { language: 'fr-FR', rate: 0.85 });
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => {});
      } else {
        if (progressPosted.current) return;
        progressPosted.current = true;
        setRunning(false);
        Speech.stop();
        void logSession({
          mode: mode ?? 'unknown',
          duration_minutes: config?.duration ?? 15,
          language: target,
        }).then((saved) => {
          setProgressNote(progressLabel(saved));
        }).catch(() => {
          setProgressNote(progressLabel(null));
        });
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => {});
      }
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [running, secondsLeft, currentPhase, phases, mode, config, target]);

  async function load() {
    if (!mode || !config) return;
    progressPosted.current = false;
    setProgressNote(null);
    setError(null);
    setLoading(true);
    try {
      const steps = mode === 'neuroflow' ? [0, 1, 2] : [0];
      const list: Phase[] = [];
      for (const step of steps) {
        const res = await fetchGuidedSession({
          mode,
          language: target,
          nativeLanguage: native,
          step,
        });
        const text = res.text?.trim();
        if (!text) throw new Error('Pas de texte retourné');
        list.push({
          title: `Phase ${step + 1}`,
          text,
          duration: Math.max(30, Math.round((config.duration * 60) / steps.length)),
        });
      }
      setPhases(list);
      setCurrentPhase(0);
      setSecondsLeft(list[0].duration);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Erreur';
      setError(`Impossible de charger la session : ${msg}`);
    } finally {
      setLoading(false);
    }
  }

  function start() {
    if (phases.length === 0) return;
    setRunning(true);
    Speech.stop();
    Speech.speak(phases[currentPhase].text, {
      language: 'fr-FR',
      rate: 0.85,
    });
  }

  function pause() {
    setRunning(false);
    Speech.stop();
  }

  if (!config) {
    return (
      <Background>
        <SafeAreaView className="flex-1 items-center justify-center">
          <Text className="text-emerald-50">Mode introuvable 🌱</Text>
          <Pressable onPress={() => router.back()} className="mt-4">
            <Text className="text-emerald-300">← Retour</Text>
          </Pressable>
        </SafeAreaView>
      </Background>
    );
  }

  const phase = phases[currentPhase];
  const minutes = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <Background>
      <SafeAreaView className="flex-1">
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 80 }}
        >
          <Pressable onPress={() => router.back()} className="mt-4 mb-4">
            <Text className="text-emerald-300">← Retour</Text>
          </Pressable>

          <Text className="text-4xl">{config.emoji}</Text>
          <Text className="mt-2 text-3xl font-bold text-emerald-50">
            {config.title}
          </Text>
          <Text className="mt-1 text-emerald-200/70">
            {config.duration} min · {config.description}
          </Text>

          {phases.length === 0 ? (
            <View className="mt-10">
              <Card>
                <Text className="text-emerald-100/90">
                  Prêt à entrer dans la zone {config.title.toLowerCase()} ?
                </Text>
                <Text className="mt-2 text-sm text-emerald-200/70">
                  NAMA va générer une session guidée sur mesure.
                </Text>
                <View className="mt-5">
                  <Button
                    testID="guided-prepare"
                    title={loading ? 'Préparation…' : 'Préparer la session'}
                    onPress={load}
                    loading={loading}
                  />
                </View>
                {error ? (
                  <Text className="mt-3 text-red-400">{error}</Text>
                ) : null}
                {progressNote ? (
                  <Text className="mt-3 text-xs text-emerald-200/70">{progressNote}</Text>
                ) : null}
              </Card>
            </View>
          ) : (
            <View className="mt-8">
              <Card>
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs uppercase tracking-wide text-emerald-300">
                    Phase {currentPhase + 1} / {phases.length}
                  </Text>
                  <Text className="text-xs text-emerald-200/70">
                    {phase?.title}
                  </Text>
                </View>
                <Text className="mt-4 text-5xl font-bold text-emerald-50">
                  {minutes}:{secs.toString().padStart(2, '0')}
                </Text>
                <Text className="mt-4 text-base text-emerald-100/90">
                  {phase?.text}
                </Text>
                {progressNote ? (
                  <Text className="mt-3 text-xs text-emerald-200/70">{progressNote}</Text>
                ) : null}
                <View className="mt-6 gap-3">
                  {running ? (
                    <Button
                      testID="guided-pause"
                      title="Pause ⏸"
                      variant="secondary"
                      onPress={pause}
                    />
                  ) : (
                    <Button
                      testID="guided-start"
                      title={
                        currentPhase === 0 && secondsLeft === phases[0].duration
                          ? 'Démarrer 🌱'
                          : 'Reprendre'
                      }
                      onPress={start}
                    />
                  )}
                  <Button
                    testID="guided-restart"
                    title="Recharger une autre session"
                    variant="ghost"
                    onPress={load}
                  />
                </View>
              </Card>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Background>
  );
}
