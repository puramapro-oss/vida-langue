'use client'

import { Pause, Play, RotateCcw, SkipForward, Volume2 } from 'lucide-react'
import Button from '@/components/ui/Button'

interface Props {
  running: boolean
  loading: boolean
  completed: boolean
  content: string
  step: number
  totalSteps: number
  onStart: () => void
  onPause: () => void
  onNext: () => void
  onReset: () => void
  onSpeak: (text: string) => void
}

export default function SessionControls({
  running,
  loading,
  completed,
  content,
  step,
  totalSteps,
  onStart,
  onPause,
  onNext,
  onReset,
  onSpeak,
}: Props) {
  const controlClass = 'min-h-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!running && !completed && (
        <Button onClick={onStart} disabled={loading} className={controlClass}>
          <Play className="h-4 w-4 mr-1" />
          Démarrer
        </Button>
      )}
      {running && (
        <Button onClick={onPause} variant="secondary" className={controlClass}>
          <Pause className="h-4 w-4 mr-1" />
          Pause
        </Button>
      )}
      {running && step < totalSteps - 1 && (
        <Button onClick={onNext} disabled={loading} variant="ghost" className={controlClass}>
          <SkipForward className="h-4 w-4 mr-1" />
          Phase suivante
        </Button>
      )}
      {(completed || running) && (
        <Button onClick={onReset} variant="ghost" className={controlClass}>
          <RotateCcw className="h-4 w-4 mr-1" />
          Recommencer
        </Button>
      )}
      {content && (
        <button
          type="button"
          onClick={() => onSpeak(content)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-4 text-sm hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          aria-label="Réécouter"
        >
          <Volume2 className="h-3.5 w-3.5" />
          Réécouter
        </button>
      )}
    </div>
  )
}
