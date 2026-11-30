'use client'

import { motion, AnimatePresence } from 'framer-motion'
import { Volume2, Loader2, Sparkles, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import { LEARNING_LANGUAGES } from '@/lib/constants'
import JourneyNotices from '@/components/sessions/JourneyNotices'
import { usePhoneticJourney } from '@/components/sessions/usePhoneticJourney'
import { readingDirection } from '@/lib/journey-continuity'

const LAYER_LABELS = {
  full_phonetic: 'Couche 1 — Pure phonétique VEDA',
  mix: 'Couche 2 — Mix doux',
  native: 'Couche 3 — Lecture native',
} as const

export default function NatifInstinctPage() {
  const journey = usePhoneticJourney()
  const samples = journey.samples

  return (
    <div className="mx-auto max-w-4xl space-y-6" data-testid="natif-instinct">
      <Link
        href={journey.sessionsHref}
        className="inline-flex min-h-11 items-center gap-1 text-sm text-[var(--text-muted)] hover:text-emerald-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <ArrowLeft className="h-4 w-4" /> {journey.backLabel}
      </Link>

      <header className="space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <Sparkles className="h-3 w-3" /> Mode Natif Instinct™
        </div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight md:text-4xl">
          Tape une phrase. Vois ton cerveau s&apos;ouvrir.
        </h1>
        <p className="max-w-2xl break-words text-[var(--text-secondary)]">
          3 couches phonétiques adaptées à ta langue maternelle. Aucune théorie. Tu lis, tu parles, tu graves.
        </p>
      </header>

      <JourneyNotices
        error={journey.error}
        retryLabel={journey.retryLabel}
        onRetry={journey.phrase.trim() ? journey.retry : undefined}
        resumedLabel={journey.resumedLabel}
        cancelledLabel={journey.cancelledLabel}
        progressNote={journey.progressNote}
        accountHref={journey.accountHref}
        accountLabel={journey.accountLabel}
      />

      <Card className="p-5">
        <form onSubmit={journey.submit} className="space-y-4" aria-busy={journey.loading}>
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0">
              <label htmlFor="native-select" className="mb-1 block text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Ta langue
              </label>
              <select
                id="native-select"
                value={journey.native}
                onChange={(event) => journey.setNative(event.target.value)}
                className="min-h-11 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                data-testid="native-select"
              >
                {LEARNING_LANGUAGES.map((language) => (
                  <option key={language.code} value={language.code} className="bg-zinc-900">
                    {language.flag} {language.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="target-select" className="mb-1 block text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Langue à apprendre
              </label>
              <select
                id="target-select"
                value={journey.target}
                onChange={(event) => journey.setTarget(event.target.value)}
                className="min-h-11 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                data-testid="target-select"
              >
                {LEARNING_LANGUAGES.map((language) => (
                  <option key={language.code} value={language.code} className="bg-zinc-900">
                    {language.flag} {language.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="phrase-input" className="mb-1 block text-xs uppercase tracking-wider text-[var(--text-muted)]">
              Ta phrase
            </label>
            <textarea
              id="phrase-input"
              value={journey.phrase}
              onChange={(event) => journey.setPhrase(event.target.value)}
              placeholder="Ex : Did you eat?"
              maxLength={500}
              rows={3}
              dir={readingDirection(journey.target)}
              className="min-h-11 w-full resize-none break-words rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-base focus:border-emerald-400 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              data-testid="phrase-input"
            />
            <div className="mt-1 flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-wrap gap-1.5">
                {samples.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => journey.setPhrase(sample)}
                    className="inline-flex min-h-11 max-w-full items-center break-words rounded-full border border-white/10 bg-white/5 px-3 text-xs text-[var(--text-secondary)] hover:border-emerald-400/40 hover:text-emerald-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    data-testid={`sample-${sample}`}
                  >
                    {sample}
                  </button>
                ))}
              </div>
              <p className="shrink-0 text-xs tabular-nums text-[var(--text-muted)]" data-testid="phrase-count">
                {journey.charLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              disabled={journey.loading || !journey.phrase.trim()}
              loading={journey.loading}
              data-testid="submit-phrase"
              className="min-h-11 min-w-0 flex-1 !bg-gradient-to-r !from-emerald-500 !to-emerald-600 !text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {journey.loading ? journey.loadingLabel : 'Graver dans mon cerveau'}
            </Button>
            {journey.loading && (
              <Button type="button" onClick={journey.cancel} data-testid="cancel-phrase" className="min-h-11 shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                {journey.cancelLabel}
              </Button>
            )}
            <Button type="button" onClick={journey.clear} data-testid="clear-phrase" className="min-h-11 shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              {journey.clearLabel}
            </Button>
          </div>
        </form>
      </Card>

      <AnimatePresence mode="wait">
        {journey.result && (
          <motion.div
            key={journey.result.source_phrase}
            initial={{ opacity: 0, y: 20, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.5 }}
            className="space-y-4"
            data-testid="phonetic-result"
          >
            <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Couches phonétiques">
              {(journey.result.layers ?? []).map((layer, index) => (
                <button
                  key={layer.graduation}
                  type="button"
                  role="tab"
                  aria-selected={journey.activeLayer === index}
                  onClick={() => journey.setActiveLayer(index as 0 | 1 | 2)}
                  className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-xs font-medium transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    journey.activeLayer === index
                      ? 'bg-emerald-500 text-white shadow-[0_0_20px_rgba(16,185,129,0.4)]'
                      : 'border border-white/10 bg-white/5 text-[var(--text-secondary)] hover:border-emerald-400/40'
                  }`}
                  data-testid={`layer-tab-${index}`}
                >
                  {LAYER_LABELS[layer.graduation]}
                </button>
              ))}
            </div>

            <Card className="space-y-5 p-6">
              {journey.result.layers?.[journey.activeLayer] && (
                <div className="space-y-4">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Phrase originale</p>
                    <div className="mt-1 flex items-start gap-3">
                      <p
                        dir={readingDirection(journey.target)}
                        className="min-w-0 flex-1 break-words font-[family-name:var(--font-display)] text-2xl font-medium md:text-3xl"
                      >
                        {journey.result.layers[journey.activeLayer].original}
                      </p>
                      <button
                        type="button"
                        onClick={() => journey.speak(journey.result?.layers?.[journey.activeLayer]?.original ?? '', journey.target)}
                        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
                        aria-label="Écouter"
                        data-testid="speak-original"
                      >
                        <Volume2 className="h-5 w-5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs uppercase tracking-wider text-emerald-400">Phonétique VEDA</p>
                    <p dir="ltr" className="mt-1 break-words font-mono text-3xl font-bold tracking-wide text-emerald-300 drop-shadow-[0_0_15px_rgba(16,185,129,0.3)] md:text-4xl">
                      {journey.result.layers[journey.activeLayer].phonetic_vida}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Sens</p>
                    <p dir={readingDirection(journey.native)} className="mt-1 break-words text-lg italic text-[var(--text-secondary)]">
                      {journey.result.layers[journey.activeLayer].micro_translation}
                    </p>
                  </div>
                </div>
              )}
            </Card>

            {journey.result.word_breakdown && journey.result.word_breakdown.length > 0 && (
              <Card className="p-6">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Mot par mot
                </h3>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {journey.result.word_breakdown.map((word, index) => (
                    <li key={`${word.word}-${index}`} className="flex min-w-0 items-baseline justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2">
                      <div className="min-w-0">
                        <p dir={readingDirection(journey.target)} className="break-words font-medium">{word.word}</p>
                        <p dir="ltr" className="break-words font-mono text-xs text-emerald-300">{word.phonetic}</p>
                      </div>
                      <p dir={readingDirection(journey.native)} className="max-w-[45%] shrink-0 break-words text-xs text-[var(--text-muted)]">{word.meaning}</p>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {journey.result.cultural_note && (
              <Card className="border-violet-500/20 bg-violet-500/5 p-4">
                <p className="break-words text-sm text-violet-200">
                  <span className="mr-1">✨</span>
                  {journey.result.cultural_note}
                </p>
              </Card>
            )}
          </motion.div>
        )}

        {journey.loading && !journey.result && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-center justify-center gap-3 py-12 text-emerald-300"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="h-5 w-5 animate-spin" />
            <span className="text-sm">{journey.loadingLabel}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
