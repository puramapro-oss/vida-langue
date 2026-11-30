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
import { acceptGuidedPreparation, guidedElapsedSeconds, guidedPausedMs, guidedPlaybackRate, guidedScoreMode, mayStartSpeech, readableFailure, speakableText, speechLocale } from '@/lib/journey-contract';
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
  const modeKey = typeof mode === 'string' ? mode : '';
  const config = SESSION_MODES.find((m) => m.slug === modeKey);
  const target = learningCode(profile);
  const native = profileNativeCode(profile);

  const [phases, setPhases] = useState<Phase[]>([]);
  const [currentPhase, setCurrentPhase] = useState(0);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [progressNote, setProgressNote] = useState<string | null>(null);
  const [startedOnce, setStartedOnce] = useState(false);
  const [savePending, setSavePending] = useState(false);
  const [saved, setSaved] = useState(false);
  const progressPosted = useRef(false);
  const posting = useRef(false);
  const startedAtRef = useRef<number | null>(null);
  const pausedMsRef = useRef(0);
  const pauseBeganRef = useRef<number | null>(null);
  const elapsedRef = useRef<number | null>(null);
  const sessionSeq = useRef(0);
  const runningRef = useRef(false);
  const preparingRef = useRef(false);
  const prepareSeq = useRef(0);
  const prepareAbortRef = useRef<AbortController | null>(null);
  const aliveRef = useRef(true);
  const modeRef = useRef(modeKey);
  const seenMode = useRef(modeKey);
  const preparedMode = useRef<string | null>(null);
  const preparedLanguage = useRef('en');
  modeRef.current = modeKey;

  useEffect(() => {
    return () => {
      aliveRef.current = false;
      prepareSeq.current += 1;
      prepareAbortRef.current?.abort();
      sessionSeq.current += 1;
      Speech.stop();
    };
  }, []);

  useEffect(() => {
    if (seenMode.current === modeKey) return;
    seenMode.current = modeKey;
    prepareSeq.current += 1;
    prepareAbortRef.current?.abort();
    sessionSeq.current += 1;
    preparingRef.current = false;
    runningRef.current = false;
    progressPosted.current = false;
    posting.current = false;
    startedAtRef.current = null;
    pausedMsRef.current = 0;
    pauseBeganRef.current = null;
    elapsedRef.current = null;
    preparedMode.current = null;
    Speech.stop();
    setRunning(false);
    setLoading(false);
    setError(null);
    setVoiceError(null);
    setProgressNote(null);
    setStartedOnce(false);
    setSavePending(false);
    setSaved(false);
    setPhases([]);
    setCurrentPhase(0);
    setSecondsLeft(0);
  }, [modeKey]);

  useEffect(() => {
    if (guidedScoreMode(preparedMode.current, modeRef.current) == null) return;
    if (!running || phases.length === 0) return;
    if (secondsLeft <= 0) {
      if (progressPosted.current) {
        runningRef.current = false;
        setRunning(false);
        return;
      }
      if (currentPhase < phases.length - 1) {
        const next = currentPhase + 1;
        setCurrentPhase(next);
        setSecondsLeft(phases[next].duration);
        Speech.stop();
        speakPhase(phases[next].text);
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => {});
      } else {
        completeSession();
      }
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [running, secondsLeft, currentPhase, phases, modeKey]);

  function speakPhase(text: string) {
    const clean = speakableText(text);
    const scoreMode = guidedScoreMode(preparedMode.current, modeRef.current);
    if (!clean || !mayStartSpeech(aliveRef.current, scoreMode != null)) return;
    setVoiceError(null);
    Speech.speak(clean, {
      language: speechLocale(preparedLanguage.current),
      rate: guidedPlaybackRate(scoreMode),
      onError: () => {
        if (!aliveRef.current) return;
        setVoiceError('La voix n\'a pas pu démarrer. Le texte reste affiché.');
      },
    });
  }

  function completeSession() {
    const scoreMode = guidedScoreMode(preparedMode.current, modeRef.current);
    if (!scoreMode || !aliveRef.current) return;
    if (progressPosted.current || posting.current) return;
    if (startedAtRef.current == null) return;
    const saveId = sessionSeq.current;
    posting.current = true;
    runningRef.current = false;
    setSavePending(false);
    setRunning(false);
    Speech.stop();
    if (elapsedRef.current == null) {
      const now = Date.now();
      elapsedRef.current = guidedElapsedSeconds(
        startedAtRef.current,
        now,
        1,
        guidedPausedMs(pausedMsRef.current, pauseBeganRef.current, now),
      );
    }
    const elapsed = elapsedRef.current;
    void logSession({
      mode: scoreMode,
      duration_seconds: elapsed,
      language: preparedLanguage.current,
    }).then((row) => {
      if (sessionSeq.current !== saveId) return;
      progressPosted.current = true;
      setSaved(true);
      setSavePending(false);
      setProgressNote(progressLabel(row));
    }).catch(() => {
      if (sessionSeq.current !== saveId) return;
      setSavePending(true);
      setProgressNote(progressLabel(null));
    }).finally(() => {
      if (sessionSeq.current === saveId) posting.current = false;
    });
    Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success
    ).catch(() => {});
  }

  async function load() {
    if (preparingRef.current || !modeKey || !config) return;
    const requestedMode = modeKey;
    const language = target;
    const nativeLanguage = native;
    preparingRef.current = true;
    const runId = ++prepareSeq.current;
    prepareAbortRef.current?.abort();
    const controller = new AbortController();
    prepareAbortRef.current = controller;
    runningRef.current = false;
    Speech.stop();
    setRunning(false);
    setError(null);
    setLoading(true);
    try {
      const steps = requestedMode === 'neuroflow' ? [0, 1, 2] : [0];
      const list: Phase[] = [];
      for (const step of steps) {
        const res = await fetchGuidedSession({
          mode: requestedMode,
          language,
          nativeLanguage,
          step,
        }, controller.signal);
        const text = speakableText(res.text);
        if (!text) throw new Error('VEDA n\'a pas pu préparer cette phase.');
        list.push({
          title: `Phase ${step + 1}`,
          text,
          duration: Math.max(30, Math.round((config.duration * 60) / steps.length)),
        });
      }
      if (!acceptGuidedPreparation(runId, prepareSeq.current)) return;
      if (modeRef.current !== requestedMode) return;
      preparedMode.current = requestedMode;
      preparedLanguage.current = language;
      sessionSeq.current += 1;
      pausedMsRef.current = 0;
      pauseBeganRef.current = null;
      elapsedRef.current = null;
      progressPosted.current = false;
      posting.current = false;
      startedAtRef.current = null;
      setStartedOnce(false);
      setSaved(false);
      setSavePending(false);
      setProgressNote(null);
      setVoiceError(null);
      setPhases(list);
      setCurrentPhase(0);
      setSecondsLeft(list[0].duration);
    } catch (e: unknown) {
      if (!acceptGuidedPreparation(runId, prepareSeq.current)) return;
      if (e instanceof Error && e.name === 'AbortError') return;
      setError(readableFailure(e, 'Connexion perdue. Réessaie.'));
    } finally {
      if (acceptGuidedPreparation(runId, prepareSeq.current)) {
        preparingRef.current = false;
        setLoading(false);
      }
    }
  }

  function start() {
    if (guidedScoreMode(preparedMode.current, modeRef.current) == null) return;
    if (phases.length === 0 || runningRef.current || saved || progressPosted.current) return;
    runningRef.current = true;
    const now = Date.now();
    if (pauseBeganRef.current != null) {
      pausedMsRef.current = guidedPausedMs(pausedMsRef.current, pauseBeganRef.current, now);
      pauseBeganRef.current = null;
    }
    if (startedAtRef.current == null) startedAtRef.current = now;
    setStartedOnce(true);
    setRunning(true);
    Speech.stop();
    speakPhase(phases[currentPhase].text);
  }

  function pause() {
    runningRef.current = false;
    if (pauseBeganRef.current == null) pauseBeganRef.current = Date.now();
    setRunning(false);
    Speech.stop();
  }

  if (!config) {
    return (
      <Background>
        <SafeAreaView className="flex-1 items-center justify-center">
          <Text className="text-emerald-50">Mode introuvable 🌱</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={() => router.back()} className="mt-4 justify-center" style={{ minHeight: 44 }}>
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
          <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={() => router.back()} className="mt-4 mb-4 justify-center" style={{ minHeight: 44 }}>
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
                  <Text className="mt-3 text-red-400" accessibilityLiveRegion="assertive">{error}</Text>
                ) : null}
                {progressNote ? (
                  <Text accessibilityLiveRegion="polite" className="mt-3 text-xs text-emerald-200/70">{progressNote}</Text>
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
                <Text
                  accessibilityLabel={`${minutes} minutes ${secs} secondes`}
                  className="mt-4 text-5xl font-bold text-emerald-50"
                >
                  {minutes}:{secs.toString().padStart(2, '0')}
                </Text>
                <Text accessibilityLiveRegion="polite" className="mt-4 text-base text-emerald-100/90">
                  {phase?.text}
                </Text>
                {progressNote ? (
                  <Text accessibilityLiveRegion="polite" className="mt-3 text-xs text-emerald-200/70">{progressNote}</Text>
                ) : null}
                {error ? (
                  <Text className="mt-3 text-sm text-red-400" accessibilityLiveRegion="assertive">{error}</Text>
                ) : null}
                {voiceError ? (
                  <Text className="mt-3 text-sm text-amber-200" accessibilityLiveRegion="polite">{voiceError}</Text>
                ) : null}
                <View className="mt-6 gap-3">
                  {saved ? null : running ? (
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
                  {startedOnce && currentPhase === phases.length - 1 && !saved ? (
                    <Button
                      testID="guided-finish"
                      title={savePending ? 'Réessayer' : 'Terminer'}
                      onPress={completeSession}
                    />
                  ) : null}
                  <Button
                    testID="guided-restart"
                    title={loading ? 'Préparation…' : 'Recharger une autre session'}
                    variant="ghost"
                    onPress={load}
                    loading={loading}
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
