'use client'

import Link from 'next/link'

interface Props {
  error: string | null
  retryLabel: string
  onRetry?: () => void
  resumedLabel: string | null
  cancelledLabel: string | null
  progressNote: string | null
  accountHref: string | null
  accountLabel: string | null
}

export default function JourneyNotices({
  error,
  retryLabel,
  onRetry,
  resumedLabel,
  cancelledLabel,
  progressNote,
  accountHref,
  accountLabel,
}: Props) {
  if (!error && !resumedLabel && !cancelledLabel && !progressNote && !accountLabel) return null

  return (
    <div className="space-y-2">
      {resumedLabel && (
        <p role="status" className="text-sm text-emerald-300" data-testid="journey-resumed">
          {resumedLabel}
        </p>
      )}
      {accountLabel && accountHref && (
        <p className="text-sm text-[var(--text-secondary)]">
          <Link href={accountHref} className="inline-flex min-h-11 items-center underline decoration-white/20 underline-offset-2 hover:text-emerald-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            {accountLabel}
          </Link>
        </p>
      )}
      {cancelledLabel && (
        <p role="status" className="text-sm text-[var(--text-secondary)]" data-testid="journey-cancelled">
          {cancelledLabel}
        </p>
      )}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100"
          data-testid="journey-error"
        >
          <p className="min-w-0 break-words">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-11 shrink-0 items-center rounded-xl border border-rose-300/30 px-4 text-sm font-medium hover:bg-rose-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {retryLabel}
            </button>
          )}
        </div>
      )}
      {progressNote && (
        <p role="status" className="text-xs text-[var(--text-muted)]" data-testid="journey-progress">
          {progressNote}
        </p>
      )}
    </div>
  )
}
