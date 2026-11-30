'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, Send, Volume2, Mic, Loader2, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import Card from '@/components/ui/Card'
import { LEARNING_LANGUAGES, APP_NAME } from '@/lib/constants'
import AIDisclosure from '@/lib/legal/components/AIDisclosure'
import JourneyNotices from '@/components/sessions/JourneyNotices'
import { useHoloJourney } from '@/components/sessions/useHoloJourney'
import { stopSpeaking } from '@/lib/elevenlabs-client'
import { readingDirection, speechLocale } from '@/lib/journey-continuity'
import { acceptVoiceTranscript, voiceCaptureOutcome } from '@/lib/journey-contract'

const PERSONAS = [
  { id: 'vendor', name: 'Vendeur de marché', emoji: '🥭', desc: 'Chaleureux, négocie, plaisante.' },
  { id: 'grandma', name: 'Mamie', emoji: '👵', desc: 'Lente, tendre, pleine d\'expressions.' },
  { id: 'friend', name: 'Ami proche', emoji: '🤙', desc: 'Argot, humour, vie quotidienne.' },
  { id: 'cop', name: 'Policier', emoji: '👮', desc: 'Formel, questions précises.' },
  { id: 'boss', name: 'Patron', emoji: '💼', desc: 'Pro, réunions, projets.' },
  { id: 'flirt', name: 'Premier rendez-vous', emoji: '💘', desc: 'Sympa, écoute, taquine.' },
] as const

type VoiceCapture = {
  lang: string
  interimResults: boolean
  onresult: ((event: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void) | null
  onerror: ((event: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

function stopCapture(current: VoiceCapture | null) {
  if (!current) return
  try {
    current.stop()
  } catch {
    // The browser already closed this capture.
  }
}

export default function HoloTalkPage() {
  const journey = useHoloJourney()
  const scrollRef = useRef<HTMLDivElement>(null)
  const captureRef = useRef<VoiceCapture | null>(null)
  const captureGen = useRef(0)
  const [listening, setListening] = useState(false)

  useEffect(() => {
    const node = scrollRef.current
    node?.scrollTo({ top: node.scrollHeight, behavior: 'smooth' })
  }, [journey.messages])

  useEffect(() => () => {
    captureGen.current += 1
    const current = captureRef.current
    captureRef.current = null
    stopCapture(current)
  }, [])

  function stopVoiceInput(keepTranscript = false) {
    if (!keepTranscript) captureGen.current += 1
    const current = captureRef.current
    captureRef.current = null
    setListening(false)
    stopCapture(current)
  }

  function startVoiceInput() {
    if (journey.streaming) return
    if (captureRef.current) {
      stopVoiceInput(true)
      return
    }
    if (typeof window === 'undefined') return
    const host = window as unknown as { SpeechRecognition?: new () => VoiceCapture; webkitSpeechRecognition?: new () => VoiceCapture }
    const Recognition = host.SpeechRecognition ?? host.webkitSpeechRecognition
    if (!Recognition) {
      toast.message(journey.voiceUnavailable)
      return
    }
    const generation = ++captureGen.current
    const rec = new Recognition()
    captureRef.current = rec
    rec.lang = speechLocale(journey.target)
    rec.interimResults = false
    rec.onresult = (event) => {
      if (!acceptVoiceTranscript(generation, captureGen.current)) return
      const transcript = event.results[0]?.[0]?.transcript ?? ''
      if (transcript) journey.setInput(transcript)
    }
    rec.onerror = (event) => {
      if (captureRef.current !== rec) return
      captureRef.current = null
      setListening(false)
      const outcome = voiceCaptureOutcome(event?.error)
      if (outcome === 'stopped') return
      toast.error(outcome === 'denied' ? journey.voiceDenied : journey.voiceMissed)
    }
    rec.onend = () => {
      if (captureRef.current === rec) {
        captureRef.current = null
        setListening(false)
      }
    }
    try {
      stopSpeaking()
      rec.start()
      setListening(true)
    } catch {
      captureGen.current += 1
      captureRef.current = null
      setListening(false)
      toast.error(journey.voiceMissed)
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-9rem)] max-w-4xl flex-col gap-4" data-testid="holotalk">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={journey.sessionsHref}
          className="inline-flex min-h-11 items-center gap-1 text-sm text-[var(--text-muted)] hover:text-violet-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <ArrowLeft className="h-4 w-4" /> {journey.backLabel}
        </Link>
        <button type="button" onClick={() => { stopVoiceInput(); journey.clear() }} className="inline-flex min-h-11 items-center text-xs text-[var(--text-muted)] hover:text-violet-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" data-testid="holo-clear">
          {journey.clearLabel}
        </button>
      </div>

      <header className="space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-300">
          <Sparkles className="h-3 w-3" /> HoloTalk™
        </div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight md:text-3xl">
          Choisis qui tu rencontres
        </h1>
      </header>

      <JourneyNotices
        error={journey.error}
        retryLabel={journey.retryLabel}
        onRetry={() => { stopVoiceInput(); journey.retry() }}
        resumedLabel={journey.resumedLabel}
        cancelledLabel={journey.cancelledLabel}
        progressNote={journey.progressNote}
        accountHref={journey.accountHref}
        accountLabel={journey.accountLabel}
      />

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {PERSONAS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              stopVoiceInput()
              if (journey.streaming) journey.cancel()
              journey.setPersona(item.id)
            }}
            aria-pressed={journey.persona === item.id}
            className={`min-h-11 min-w-0 rounded-2xl border p-2.5 text-left transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              journey.persona === item.id
                ? 'border-violet-400/60 bg-violet-500/15 text-violet-100'
                : 'border-white/10 bg-white/[0.03] hover:border-white/20'
            }`}
            data-testid={`persona-${item.id}`}
          >
            <div className="text-2xl">{item.emoji}</div>
            <div className="mt-1 break-words text-xs font-medium">{item.name}</div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <select
          value={journey.native}
          onChange={(event) => journey.setNative(event.target.value)}
          className="min-h-11 min-w-0 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm focus:border-violet-400 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          aria-label="Langue maternelle"
          data-testid="holo-native"
        >
          {LEARNING_LANGUAGES.map((language) => (
            <option key={language.code} value={language.code} className="bg-zinc-900">
              Ma langue : {language.flag} {language.name}
            </option>
          ))}
        </select>
        <select
          value={journey.target}
          onChange={(event) => {
            stopVoiceInput()
            journey.setTarget(event.target.value)
          }}
          className="min-h-11 min-w-0 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm focus:border-violet-400 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          aria-label="Langue à pratiquer"
          data-testid="holo-target"
        >
          {LEARNING_LANGUAGES.map((language) => (
            <option key={language.code} value={language.code} className="bg-zinc-900">
              Je parle : {language.flag} {language.name}
            </option>
          ))}
        </select>
      </div>

      <AIDisclosure appName={APP_NAME} className="text-xs text-[var(--text-muted)]" />

      <Card className="flex min-h-0 flex-1 flex-col overflow-hidden p-0">
        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
          {journey.messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-sm text-[var(--text-muted)]">
              <p className="break-words">Lance la conversation. VEDA t&apos;écoute.</p>
              <p className="break-words text-xs">Si tu écris dans ta langue, VEDA répondra dans la langue cible et te traduira.</p>
            </div>
          )}
          <AnimatePresence initial={false}>
            {journey.messages.map((message, index) => (
              <motion.div
                key={`${journey.persona}-${index}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                data-testid={`msg-${index}`}
              >
                <div
                  dir={readingDirection(message.role === 'user' ? journey.native : journey.target)}
                  className={`group relative max-w-[85%] break-words rounded-2xl px-4 py-2.5 text-sm ${
                    message.role === 'user'
                      ? 'bg-violet-500/20 text-violet-50'
                      : 'border border-white/10 bg-white/[0.03] text-[var(--text-primary)]'
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{message.content || (journey.streaming && index === journey.messages.length - 1 ? '…' : '')}</p>
                  {message.role === 'assistant' && message.content && (
                    <button
                      type="button"
                      onClick={() => { stopVoiceInput(); journey.speak(message.content) }}
                      className="absolute -right-2 -top-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-violet-400/30 bg-zinc-900 text-violet-300 hover:bg-violet-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300"
                      aria-label="Réécouter"
                    >
                      <Volume2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <form onSubmit={(event) => { stopVoiceInput(); journey.send(event) }} className="flex items-center gap-2 border-t border-white/5 p-3">
          <button
            type="button"
            onClick={startVoiceInput}
            disabled={journey.streaming}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-violet-300 hover:bg-violet-500/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50"
            aria-label="Parler"
            aria-pressed={listening}
            data-testid="voice-input"
          >
            <Mic className="h-4 w-4" />
          </button>
          <input
            aria-label="Tape ou clique sur le micro…"
            value={journey.input}
            onChange={(event) => journey.setInput(event.target.value)}
            placeholder="Tape ou clique sur le micro…"
            disabled={journey.streaming}
            dir={readingDirection(journey.target)}
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm focus:border-violet-400 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50"
            data-testid="holo-input"
          />
          {journey.streaming ? (
            <button
              type="button"
              onClick={() => { stopVoiceInput(); journey.cancel() }}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-white/15 px-3 text-xs text-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              data-testid="holo-cancel"
            >
              {journey.cancelLabel}
            </button>
          ) : (
            <button
              type="submit"
              disabled={!journey.input.trim()}
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50"
              aria-label="Envoyer"
              data-testid="holo-send"
            >
              {journey.streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          )}
        </form>
      </Card>
    </div>
  )
}
