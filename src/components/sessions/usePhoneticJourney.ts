'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { LEARNING_LANGUAGES } from '@/lib/constants'
import { useAuth } from '@/hooks/useAuth'
import { speakWithElevenLabs, stopSpeaking } from '@/lib/elevenlabs-client'
import { beginSingleAttempt, boundedNotice } from '@/lib/journey-contract'
import {
  accountLanguages,
  confirmedSession,
  draftKey,
  formatJourneyCount,
  formatJourneyStamp,
  isAbortError,
  isPhoneticDraftData,
  speakableText,
  pickJourneyLanguages,
  readDraft,
  serializeDraft,
  shouldRecordProgress,
  withLocale,
  writeDraft,
  type PhoneticDraftData,
} from '@/lib/journey-continuity'

export interface PhoneticLayer {
  original: string
  phonetic_vida: string
  micro_translation: string
  graduation: 'full_phonetic' | 'mix' | 'native'
}

export interface PhoneticResponse {
  source_phrase: string
  source_language: string
  native_language: string
  layers: PhoneticLayer[]
  word_breakdown: Array<{ word: string; phonetic: string; meaning: string }>
  cultural_note?: string
}

const SAMPLE_PHRASES: Record<string, string[]> = {
  en: ['Did you eat?', 'What time is it?', 'I want to go home', 'Where is the bathroom?'],
  es: ['¿Cómo estás?', 'Buenos días', 'No entiendo', '¿Dónde está la playa?'],
  it: ['Buongiorno', 'Vorrei un caffè', 'Quanto costa?', 'Sono qui'],
  de: ['Guten Tag', 'Wie heißt du?', 'Ich liebe dich', 'Wo ist der Bahnhof?'],
  pt: ['Bom dia', 'Tudo bem?', 'Obrigado', 'Onde fica a praia?'],
  ja: ['こんにちは', 'ありがとう', 'お元気ですか', 'どこですか'],
}

function browserStorage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

export function usePhoneticJourney() {
  const locale = useLocale()
  const t = useTranslations('journey')
  const { profile, user, loading: authLoading } = useAuth()
  const [phrase, setPhrase] = useState('')
  const [target, setTarget] = useState('en')
  const [native, setNative] = useState('fr')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<PhoneticResponse | null>(null)
  const [activeLayer, setActiveLayer] = useState<0 | 1 | 2>(0)
  const [error, setError] = useState<string | null>(null)
  const [cancelledLabel, setCancelledLabel] = useState<string | null>(null)
  const [resumedAt, setResumedAt] = useState<string | null>(null)
  const [fromAccount, setFromAccount] = useState(false)
  const [missingAccount, setMissingAccount] = useState(false)
  const [progressNote, setProgressNote] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const attemptRef = useRef(false)
  const requestRef = useRef(0)
  const booted = useRef(false)

  useEffect(() => {
    if (authLoading || booted.current) return
    booted.current = true
    const draft = readDraft(browserStorage(), draftKey(user?.id, 'phonetic'), isPhoneticDraftData)
    const account = accountLanguages(profile)
    const known = LEARNING_LANGUAGES.map((language) => language.code)
    const picked = pickJourneyLanguages({
      draftNative: draft?.data.native,
      draftTarget: draft?.data.target,
      accountNative: account.native,
      accountTarget: account.target,
      known,
    })
    setNative(picked.native)
    setTarget(picked.target)
    setFromAccount(picked.fromAccount && !draft)
    setMissingAccount(!draft && !account.native && !account.target)
    if (draft) {
      setPhrase(draft.data.phrase)
      setResult(isResponse(draft.data.result) ? draft.data.result : null)
      setActiveLayer(draft.data.activeLayer as 0 | 1 | 2)
      setResumedAt(draft.savedAt)
    }
    setReady(true)
  }, [authLoading, profile, user?.id])

  useEffect(() => {
    if (!ready) return
    const key = draftKey(user?.id, 'phonetic')
    const data: PhoneticDraftData = { phrase, native, target, activeLayer, result }
    const raw = !phrase && !result ? null : serializeDraft(data)
    writeDraft(browserStorage(), key, raw)
  }, [ready, phrase, native, target, activeLayer, result, user?.id])

  useEffect(() => () => {
    abortRef.current?.abort()
    stopSpeaking()
  }, [])

  async function submit(event?: FormEvent) {
    event?.preventDefault()
    const text = phrase.trim()
    if (!text || loading) return
    if (!beginSingleAttempt(attemptRef)) return
    stopSpeaking()
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const requestId = ++requestRef.current
    setLoading(true)
    setError(null)
    setCancelledLabel(null)
    setResult(null)
    setActiveLayer(0)
    try {
      const res = await fetch('/api/phonetic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ phrase: text, targetLanguage: target, nativeLanguage: native }),
      })
      const data = await res.json() as PhoneticResponse & { error?: string }
      if (!shouldRecordProgress(requestRef.current === requestId)) return
      if (!res.ok) {
        setError(boundedNotice(data.error, t('error')))
        return
      }
      setResult(data)
      void recordProgress(requestId, controller)
    } catch (err) {
      if (isAbortError(err) || requestRef.current !== requestId) return
      setError(t('offline'))
    } finally {
      if (requestRef.current === requestId) {
        attemptRef.current = false
        setLoading(false)
      }
    }
  }

  async function recordProgress(requestId: number, controller: AbortController) {
    try {
      if (!shouldRecordProgress(requestRef.current === requestId)) return
      const logged = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ mode: 'phonetic', language: target, duration_seconds: 60, words_learned: 1 }),
      })
      if (!shouldRecordProgress(requestRef.current === requestId)) return
      const payload = await logged.json().catch(() => null)
      const saved = logged.ok ? confirmedSession(payload) : null
      setProgressNote(saved
        ? t('progressSaved', { xp: formatJourneyCount(locale, saved.xp) })
        : t('progressPending'))
    } catch (err) {
      if (isAbortError(err) || requestRef.current !== requestId) return
      setProgressNote(t('progressPending'))
    }
  }

  function cancel() {
    if (!loading && !attemptRef.current) return
    attemptRef.current = false
    abortRef.current?.abort()
    requestRef.current += 1
    stopSpeaking()
    setLoading(false)
    setError(null)
    setCancelledLabel(t('cancelled'))
  }

  function clear() {
    attemptRef.current = false
    abortRef.current?.abort()
    requestRef.current += 1
    stopSpeaking()
    setLoading(false)
    setPhrase('')
    setResult(null)
    setActiveLayer(0)
    setError(null)
    setCancelledLabel(null)
    setResumedAt(null)
    setProgressNote(null)
    writeDraft(browserStorage(), draftKey(user?.id, 'phonetic'), null)
  }

  const stamp = resumedAt ? formatJourneyStamp(locale, resumedAt) : null
  const samples = SAMPLE_PHRASES[target] ?? SAMPLE_PHRASES.en ?? []

  return {
    native,
    setNative,
    target,
    setTarget,
    phrase,
    setPhrase,
    loading,
    result,
    activeLayer,
    setActiveLayer,
    error,
    cancelledLabel,
    progressNote,
    samples,
    sessionsHref: withLocale(locale, '/dashboard/sessions'),
    accountHref: withLocale(locale, '/onboarding'),
    accountLabel: missingAccount ? t('setAccountLanguages') : fromAccount ? t('accountLanguages') : null,
    resumedLabel: stamp ? t('resumed', { date: stamp }) : null,
    charLabel: `${formatJourneyCount(locale, phrase.length)} / ${formatJourneyCount(locale, 500)}`,
    retryLabel: t('retry'),
    cancelLabel: t('cancel'),
    clearLabel: t('clear'),
    backLabel: t('backSessions'),
    loadingLabel: t('loading'),
    submit,
    cancel,
    retry: () => { void submit() },
    clear,
    speak: (text: string, lang: string) => {
      const clean = speakableText(text)
      if (!clean) return
      void speakWithElevenLabs(clean, lang).catch(() => setError(t('voiceFailed')))
    },
  }
}

function isResponse(value: unknown): value is PhoneticResponse {
  if (!value || typeof value !== 'object') return false
  return Array.isArray((value as PhoneticResponse).layers)
}
