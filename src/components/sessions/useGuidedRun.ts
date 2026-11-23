'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useAuth } from '@/hooks/useAuth'
import { LEARNING_LANGUAGES } from '@/lib/constants'
import { speakWithElevenLabs, stopSpeaking } from '@/lib/elevenlabs-client'
import {
  accountLanguages,
  confirmedSession,
  formatJourneyCount,
  guidedElapsedSeconds,
  guidedStartKind,
  isAbortError,
  knownLanguage,
  speakableText,
} from '@/lib/journey-continuity'
import { profileNativeCode } from '@/lib/profile-native'

interface Input {
  mode: 'neuroflow' | 'sleep' | 'hypno' | 'reality' | 'group' | 'spiritual'
  durationMin: number
  phaseCount: number
  initialTopic: string
  initialScenario: string
}

export function useGuidedRun({
  mode,
  durationMin,
  phaseCount,
  initialTopic,
  initialScenario,
}: Input) {
  const { profile } = useAuth()
  const locale = useLocale()
  const t = useTranslations('journey')
  const [target, setTarget] = useState('en')
  const [native, setNative] = useState('fr')
  const [topic, setTopic] = useState(initialTopic)
  const [scenario, setScenario] = useState(initialScenario)
  const [step, setStep] = useState(0)
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(false)
  const [running, setRunning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(durationMin * 60)
  const [completed, setCompleted] = useState(false)
  const [savePending, setSavePending] = useState(false)
  const startedAtRef = useRef<number | null>(null)
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const finishedRef = useRef(false)
  const deliveredRef = useRef(false)
  const pausedRef = useRef(false)
  const postingRef = useRef(false)
  const saveSeqRef = useRef(0)
  const saveAbortRef = useRef<AbortController | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const requestRef = useRef(0)
  const speakTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hydratedRef = useRef(false)

  useEffect(() => {
    if (hydratedRef.current || !profile) return
    hydratedRef.current = true
    const account = accountLanguages(profile)
    const codes = LEARNING_LANGUAGES.map((language) => language.code)
    const nativeCode = knownLanguage(codes, profileNativeCode(profile))
    const targetCode = knownLanguage(
      codes,
      profileNativeCode({ language_native: account.target ?? '' }, 'en'),
    )
    if (nativeCode) setNative(nativeCode)
    if (account.target && targetCode) setTarget(targetCode)
  }, [profile])

  useEffect(() => () => {
    abortRef.current?.abort()
    saveSeqRef.current += 1
    saveAbortRef.current?.abort()
    if (speakTimerRef.current) clearTimeout(speakTimerRef.current)
  }, [])

  const finish = useCallback(async () => {
    if (finishedRef.current) return
    abortRef.current?.abort()
    requestRef.current += 1
    if (speakTimerRef.current) clearTimeout(speakTimerRef.current)
    setLoading(false)
    pausedRef.current = true
    if (!deliveredRef.current) {
      setRunning(false)
      stopSpeaking()
      return
    }
    if (postingRef.current) return
    postingRef.current = true
    const saveId = ++saveSeqRef.current
    saveAbortRef.current?.abort()
    const saveController = new AbortController()
    saveAbortRef.current = saveController
    setRunning(false)
    setCompleted(true)
    setSavePending(false)
    stopSpeaking()
    const elapsed = guidedElapsedSeconds(startedAtRef.current, Date.now(), durationMin * 60)
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: saveController.signal,
        body: JSON.stringify({ mode, language: target, duration_seconds: elapsed }),
      })
      if (saveSeqRef.current !== saveId) return
      const payload = await res.json().catch(() => null)
      const saved = res.ok ? confirmedSession(payload) : null
      if (saved) {
        finishedRef.current = true
        setSavePending(false)
        toast.success(t('progressSaved', { xp: formatJourneyCount(locale, saved.xp) }))
        return
      }
      setSavePending(true)
      toast.message(t('progressPending'))
    } catch (error) {
      if (saveSeqRef.current !== saveId || isAbortError(error)) return
      setSavePending(true)
      toast.message(t('progressPending'))
    } finally {
      if (saveSeqRef.current === saveId) postingRef.current = false
    }
  }, [mode, target, durationMin, t, locale])

  useEffect(() => {
    if (!running) return
    tickRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (tickRef.current) clearInterval(tickRef.current)
          void finish()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => {
      if (tickRef.current) clearInterval(tickRef.current)
    }
  }, [running, finish])

  function speak(text: string) {
    const clean = speakableText(text)
    if (!clean) return
    void speakWithElevenLabs(clean, target).catch(() => {
      toast.message(t('voiceFailed'))
    })
  }

  async function generate(nextStep: number): Promise<boolean> {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const requestId = ++requestRef.current
    if (speakTimerRef.current) clearTimeout(speakTimerRef.current)
    setLoading(true)
    try {
      const res = await fetch('/api/sessions/guided', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          mode,
          language: target,
          nativeLanguage: native,
          step: nextStep,
          topic: topic || undefined,
          scenario: scenario || undefined,
        }),
      })
      const data = await res.json().catch(() => null) as { error?: unknown; text?: unknown } | null
      if (requestRef.current !== requestId) return false
      const text = speakableText(typeof data?.text === 'string' ? data.text : null)
      if (!res.ok || !text) {
        const apiError = typeof data?.error === 'string' ? data.error : ''
        toast.error(apiError || t('error'))
        if (!deliveredRef.current) setRunning(false)
        return false
      }
      deliveredRef.current = true
      setContent(text)
      speakTimerRef.current = setTimeout(() => {
        if (requestRef.current !== requestId || pausedRef.current) return
        speak(text)
      }, 300)
      return true
    } catch (error) {
      if (isAbortError(error) || requestRef.current !== requestId) return false
      toast.error(t('offline'))
      if (!deliveredRef.current) setRunning(false)
      return false
    } finally {
      if (requestRef.current === requestId) setLoading(false)
    }
  }

  async function start() {
    pausedRef.current = false
    if (guidedStartKind(deliveredRef.current, finishedRef.current) === 'resume') {
      setRunning(true)
      if (startedAtRef.current == null) startedAtRef.current = Date.now()
      speak(content)
      return
    }
    saveAbortRef.current?.abort()
    saveSeqRef.current += 1
    postingRef.current = false
    finishedRef.current = false
    deliveredRef.current = false
    setSavePending(false)
    setRunning(true)
    setCompleted(false)
    setStep(0)
    setContent('')
    setSecondsLeft(durationMin * 60)
    startedAtRef.current = Date.now()
    await generate(0)
  }

  async function next() {
    if (loading) return
    const nextStep = step + 1
    if (nextStep >= phaseCount) {
      void finish()
      return
    }
    const accepted = await generate(nextStep)
    if (accepted) setStep(nextStep)
  }

  function pause() {
    pausedRef.current = true
    setRunning(false)
    if (speakTimerRef.current) clearTimeout(speakTimerRef.current)
    stopSpeaking()
  }

  function reset() {
    finishedRef.current = false
    deliveredRef.current = false
    saveAbortRef.current?.abort()
    saveSeqRef.current += 1
    postingRef.current = false
    setSavePending(false)
    abortRef.current?.abort()
    requestRef.current += 1
    if (speakTimerRef.current) clearTimeout(speakTimerRef.current)
    pause()
    setStep(0)
    setContent('')
    setSecondsLeft(durationMin * 60)
    setCompleted(false)
    startedAtRef.current = null
  }

  return {
    native,
    setNative,
    target,
    setTarget,
    topic,
    setTopic,
    scenario,
    setScenario,
    step,
    content,
    loading,
    running,
    completed,
    savePending,
    secondsLeft,
    start,
    pause,
    next,
    reset,
    finish,
    speak,
  }
}
