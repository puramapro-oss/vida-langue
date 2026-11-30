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
  isHoloDraftData,
  speakableText,
  pickJourneyLanguages,
  readDraft,
  serializeDraft,
  shouldRecordProgress,
  withLocale,
  writeDraft,
  type HoloDraftData,
  type HoloMessage,
} from '@/lib/journey-continuity'

const EMPTY_MESSAGES: HoloMessage[] = []

function browserStorage(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

export function useHoloJourney() {
  const locale = useLocale()
  const t = useTranslations('journey')
  const { profile, user, loading: authLoading } = useAuth()
  const [persona, setPersona] = useState('friend')
  const [target, setTarget] = useState('en')
  const [native, setNative] = useState('fr')
  const [threads, setThreads] = useState<Record<string, HoloMessage[]>>({})
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cancelledLabel, setCancelledLabel] = useState<string | null>(null)
  const [resumedAt, setResumedAt] = useState<string | null>(null)
  const [fromAccount, setFromAccount] = useState(false)
  const [missingAccount, setMissingAccount] = useState(false)
  const [progressNote, setProgressNote] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const attemptRef = useRef(false)
  const booted = useRef(false)
  const messages = threads[persona] ?? EMPTY_MESSAGES

  useEffect(() => {
    if (authLoading || booted.current) return
    booted.current = true
    const draft = readDraft(browserStorage(), draftKey(user?.id, 'holotalk'), isHoloDraftData)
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
      setPersona(draft.data.persona || 'friend')
      setThreads(draft.data.threads)
      setResumedAt(draft.savedAt)
    }
    setReady(true)
  }, [authLoading, profile, user?.id])

  useEffect(() => {
    if (!ready) return
    const data: HoloDraftData = { persona, native, target, threads }
    const hasText = Object.values(threads).some((list) => list.length > 0)
    writeDraft(browserStorage(), draftKey(user?.id, 'holotalk'), hasText ? serializeDraft(data) : null)
  }, [ready, persona, native, target, threads, user?.id])

  useEffect(() => () => {
    abortRef.current?.abort()
    stopSpeaking()
  }, [])

  function updateThread(personaId: string, next: HoloMessage[]) {
    setThreads((prev) => ({ ...prev, [personaId]: next }))
  }

  async function recordProgress(language: string, controller: AbortController) {
    try {
      if (!shouldRecordProgress(abortRef.current === controller)) return
      const logged = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ mode: 'holotalk', language, duration_seconds: 30 }),
      })
      if (!shouldRecordProgress(abortRef.current === controller)) return
      const payload = await logged.json().catch(() => null)
      const saved = logged.ok ? confirmedSession(payload) : null
      setProgressNote(saved
        ? t('progressSaved', { xp: formatJourneyCount(locale, saved.xp) })
        : t('progressPending'))
    } catch (err) {
      if (isAbortError(err) || abortRef.current !== controller) return
      setProgressNote(t('progressPending'))
    }
  }

  async function send(event?: FormEvent) {
    event?.preventDefault()
    const personaId = persona
    const current = (threads[personaId] ?? []).filter((message) => message.content.trim())
    const typed = input.trim()
    const last = current[current.length - 1]
    const resend = !typed && last?.role === 'user'
    const text = typed || (resend ? last.content : '')
    if (!text || streaming) return
    if (!beginSingleAttempt(attemptRef)) return
    stopSpeaking()
    const history = resend ? current.slice(0, -1) : current
    const sent = [...history, { role: 'user' as const, content: text }]
    updateThread(personaId, [...sent, { role: 'assistant', content: '' }])
    setInput('')
    setError(null)
    setCancelledLabel(null)
    setStreaming(true)
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    try {
      const res = await fetch('/api/holotalk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ messages: sent, persona: personaId, targetLanguage: target, nativeLanguage: native }),
      })
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: '' })) as { error?: string }
        updateThread(personaId, sent)
        setError(boundedNotice(err.error, t('error')))
        return
      }
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let acc = ''
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        acc += decoder.decode(value, { stream: true })
        updateThread(personaId, [...sent, { role: 'assistant', content: acc }])
      }
      if (!shouldRecordProgress(abortRef.current === controller, acc)) {
        if (abortRef.current === controller) {
          updateThread(personaId, sent)
          setError(t('error'))
        }
        return
      }
      const spoken = speakableText(acc)
      if (spoken) {
        void speakWithElevenLabs(spoken, target).catch(() => setError(t('voiceFailed')))
      }
      void recordProgress(target, controller)
    } catch (err) {
      if (isAbortError(err)) return
      updateThread(personaId, sent)
      setError(t('offline'))
    } finally {
      if (abortRef.current === controller) {
        attemptRef.current = false
        setStreaming(false)
      }
    }
  }

  function cancel() {
    if (!streaming && !attemptRef.current) return
    attemptRef.current = false
    abortRef.current?.abort()
    abortRef.current = null
    stopSpeaking()
    setStreaming(false)
    setThreads((prev) => {
      const list = prev[persona] ?? []
      const last = list[list.length - 1]
      if (last?.role === 'assistant' && !last.content.trim()) {
        return { ...prev, [persona]: list.slice(0, -1) }
      }
      return prev
    })
    setCancelledLabel(t('cancelled'))
  }

  function clear() {
    attemptRef.current = false
    abortRef.current?.abort()
    abortRef.current = null
    stopSpeaking()
    setStreaming(false)
    setThreads((prev) => ({ ...prev, [persona]: [] }))
    setInput('')
    setError(null)
    setCancelledLabel(null)
    setResumedAt(null)
    setProgressNote(null)
  }

  const stamp = resumedAt ? formatJourneyStamp(locale, resumedAt) : null

  return {
    persona,
    setPersona,
    target,
    setTarget,
    native,
    setNative,
    messages,
    input,
    setInput,
    streaming,
    error,
    cancelledLabel,
    progressNote,
    sessionsHref: withLocale(locale, '/dashboard/sessions'),
    accountHref: withLocale(locale, '/onboarding'),
    accountLabel: missingAccount ? t('setAccountLanguages') : fromAccount ? t('accountLanguages') : null,
    resumedLabel: stamp ? t('resumed', { date: stamp }) : null,
    retryLabel: t('retry'),
    voiceMissed: t('voiceCaptureMissed'),
    voiceDenied: t('voiceCaptureDenied'),
    voiceUnavailable: t('voiceCaptureUnavailable'),
    cancelLabel: t('cancel'),
    clearLabel: t('clear'),
    backLabel: t('backSessions'),
    send,
    cancel,
    retry: () => { void send() },
    clear,
    speak: (text: string) => {
      const clean = speakableText(text)
      if (!clean) return
      void speakWithElevenLabs(clean, target).catch(() => setError(t('voiceFailed')))
    },
  }
}
