'use client'

import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, Loader2 } from 'lucide-react'
import Card from '@/components/ui/Card'
import { withLocale } from '@/lib/journey-continuity'
import SessionSetup from './SessionSetup'
import SessionProgress from './SessionProgress'
import SessionControls from './SessionControls'
import { useGuidedRun } from './useGuidedRun'

export type GuidedMode = 'neuroflow' | 'sleep' | 'hypno' | 'reality' | 'group' | 'spiritual'

interface Phase {
  title: string
  description: string
}

interface Props {
  mode: GuidedMode
  badge: string
  title: string
  intro: string
  durationMin: number
  /** Accepted so the guided pages typecheck. Playback rate stays in the TTS client. */
  ttsRate?: number
  phases: Phase[]
  accentColor: string
  accentBg: string
  topicOptions?: { value: string; label: string }[]
  scenarioOptions?: { value: string; label: string }[]
}

export default function GuidedSession({
  mode,
  badge,
  title,
  intro,
  durationMin,
  phases,
  accentColor,
  accentBg,
  topicOptions,
  scenarioOptions,
}: Props) {
  const locale = useLocale()
  const t = useTranslations('journey')
  const run = useGuidedRun({
    mode,
    durationMin,
    phaseCount: phases.length,
    initialTopic: topicOptions?.[0]?.value ?? '',
    initialScenario: scenarioOptions?.[0]?.value ?? '',
  })
  const minutes = Math.floor(run.secondsLeft / 60)
  const seconds = run.secondsLeft % 60
  const progress = ((durationMin * 60 - run.secondsLeft) / (durationMin * 60)) * 100

  return (
    <div className="mx-auto max-w-3xl space-y-6" data-testid={`session-${mode}`}>
      <Link
        href={withLocale(locale, '/dashboard/sessions')}
        className="inline-flex min-h-11 items-center gap-1 text-sm text-[var(--text-muted)] hover:text-emerald-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <ArrowLeft className="h-4 w-4" /> {t('backSessions')}
      </Link>

      <header className="space-y-2">
        <div
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${accentBg}`}
          style={{ borderColor: `${accentColor}30`, color: accentColor }}
        >
          {badge}
        </div>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight md:text-3xl">
          {title}
        </h1>
        <p className="max-w-2xl text-sm text-[var(--text-secondary)]">{intro}</p>
      </header>

      <SessionSetup
        native={run.native}
        target={run.target}
        topic={run.topic}
        scenario={run.scenario}
        disabled={run.running}
        onNativeChange={run.setNative}
        onTargetChange={run.setTarget}
        onTopicChange={run.setTopic}
        onScenarioChange={run.setScenario}
        topicOptions={topicOptions}
        scenarioOptions={scenarioOptions}
      />

      <Card className="space-y-5 p-6">
        <SessionProgress
          step={run.step}
          totalSteps={phases.length}
          phaseTitle={phases[run.step]?.title ?? t('loading')}
          minutesLeft={minutes}
          secondsLeft={seconds}
          progress={progress}
          accentColor={accentColor}
        />

        <p className="text-sm text-[var(--text-secondary)]">{phases[run.step]?.description}</p>

        <div className="min-h-[140px] rounded-2xl border border-white/10 bg-white/[0.02] p-5">
          {run.loading ? (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-[var(--text-muted)]" role="status">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {t('loading')}
            </div>
          ) : run.content ? (
            <p className="whitespace-pre-wrap text-base leading-relaxed text-[var(--text-primary)]" aria-live="polite">{run.content}</p>
          ) : (
            <p className="text-center text-sm text-[var(--text-muted)]" role="status">
              {run.completed ? t('sessionDone') : t('startHint')}
            </p>
          )}
        </div>

        {!run.running && !run.completed && run.content && !run.loading && (
          <p className="text-sm text-[var(--text-secondary)]" role="status">{t('pausedHint')}</p>
        )}

        {run.completed && run.content && (
          <p className="text-sm text-emerald-200" role="status">{t('sessionDone')}</p>
        )}

        {run.running && run.step >= phases.length - 1 && (
          <button
            type="button"
            onClick={() => void run.finish()}
            disabled={run.loading}
            className="inline-flex min-h-11 items-center rounded-full bg-emerald-500 px-4 text-sm font-medium text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50"
          >
            {t('finish')}
          </button>
        )}

        {run.savePending && (
          <button
            type="button"
            onClick={() => void run.finish()}
            className="inline-flex min-h-11 items-center rounded-full border border-emerald-300/50 px-4 text-sm font-medium text-emerald-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {t('retry')}
          </button>
        )}

        <SessionControls
          running={run.running}
          loading={run.loading}
          completed={run.completed}
          content={run.content}
          step={run.step}
          totalSteps={phases.length}
          onStart={run.start}
          onPause={run.pause}
          onNext={run.next}
          onReset={run.reset}
          onSpeak={run.speak}
        />
      </Card>
    </div>
  )
}
