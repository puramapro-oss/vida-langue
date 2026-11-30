'use client'

// RetentionLadder — échelle anti-résiliation (RETENTION-BRIEF.md §2, MOULE-RETENTION.md §3).
// Remplace l'ancienne étape "offer" (-50% à vie, sans condition) du CancellationWizard.
// Palier absent (VIDA-LANGUE n'a qu'un seul tier payant, D01 DECISIONS.md).

import { useState } from 'react'
import { Sparkles, PauseCircle, CalendarClock, Heart } from 'lucide-react'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import type { RetentionStep } from '@purama/retention'

interface Pertes {
  filleulsActifs: number
  gainsParrainageCents: number
}

interface Props {
  steps: RetentionStep[]
  pertes: Pertes
  busy: boolean
  onAction: (step: 'pause' | 'annuel' | 'discount50', payload?: { months?: 1 | 2 | 3 }) => Promise<{ ok: boolean; message: string }>
  onSkipToConfirm: () => void
  onAllDeclined: () => void
}

const LADDER_ORDER: RetentionStep[] = ['pertes', 'pause', 'annuel', 'discount50']

export default function RetentionLadder({ steps, pertes, busy, onAction, onSkipToConfirm, onAllDeclined }: Props) {
  const shown = LADDER_ORDER.filter((s) => steps.includes(s))
  const [index, setIndex] = useState(0)
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)

  const current = shown[index]
  if (!current || result?.ok) {
    if (result?.ok) {
      return (
        <Card className="p-6 text-center">
          <Heart className="mx-auto h-8 w-8 text-emerald-400" />
          <p className="mt-3 text-sm text-white">{result.message}</p>
        </Card>
      )
    }
    // Toutes les étapes déclinées, rien d'accepté.
    onAllDeclined()
    return null
  }

  function next() {
    if (index + 1 < shown.length) setIndex(index + 1)
    else onAllDeclined()
  }

  async function accept(payload?: { months?: 1 | 2 | 3 }) {
    const r = await onAction(current as 'pause' | 'annuel' | 'discount50', payload)
    setResult(r)
    if (!r.ok) next()
  }

  const SkipLink = (
    <button
      onClick={onSkipToConfirm}
      className="mt-4 w-full text-center text-xs text-[var(--text-muted)] underline underline-offset-4 hover:text-[var(--text-secondary)]"
    >
      Résilier quand même
    </button>
  )

  if (current === 'pertes') {
    return (
      <Card className="p-6">
        <p className="text-xs uppercase tracking-wider text-emerald-300">Avant de partir</p>
        <h2 className="mt-2 text-xl font-bold text-white">Ce que tu gardes en restant</h2>
        <div className="mt-4 space-y-2 text-sm text-[var(--text-secondary)]">
          {pertes.filleulsActifs > 0 && (
            <p>{pertes.filleulsActifs} filleul{pertes.filleulsActifs > 1 ? 's' : ''} abonné{pertes.filleulsActifs > 1 ? 's' : ''} grâce à toi.</p>
          )}
          {pertes.gainsParrainageCents > 0 && (
            <p>{(pertes.gainsParrainageCents / 100).toFixed(2)} € de gains de parrainage cumulés.</p>
          )}
          {pertes.filleulsActifs === 0 && pertes.gainsParrainageCents === 0 && (
            <p>Ton accès complet à VEDA et ton historique d&apos;apprentissage.</p>
          )}
        </div>
        <Button onClick={next} disabled={busy} className="mt-6 w-full">Continuer</Button>
        {SkipLink}
      </Card>
    )
  }

  if (current === 'pause') {
    return (
      <Card className="p-6">
        <div className="flex items-start gap-3">
          <PauseCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-400" />
          <div className="flex-1">
            <h2 className="text-xl font-bold text-white">Fais juste une pause</h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Zéro prélèvement pendant la pause. Ton compte, tes progrès et tes filleuls sont conservés.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {([1, 2, 3] as const).map((m) => (
                <Button key={m} variant="secondary" disabled={busy} onClick={() => accept({ months: m })}>
                  {m} mois
                </Button>
              ))}
            </div>
            <Button variant="ghost" onClick={next} disabled={busy} className="mt-3 w-full text-xs">
              Non merci, continuer
            </Button>
          </div>
        </div>
        {SkipLink}
      </Card>
    )
  }

  if (current === 'annuel') {
    return (
      <Card className="p-6">
        <div className="flex items-start gap-3">
          <CalendarClock className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-400" />
          <div className="flex-1">
            <h2 className="text-xl font-bold text-white">Passe à l&apos;annuel, économise 30%</h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              108 €/an au lieu de 154,80 € en mensuel. 12 mois verrouillés, même accès complet.
            </p>
            <Button onClick={() => accept()} disabled={busy} className="mt-4 w-full">
              {busy ? 'Application…' : 'Passer à l\'annuel'}
            </Button>
            <Button variant="ghost" onClick={next} disabled={busy} className="mt-2 w-full text-xs">
              Non merci, continuer
            </Button>
          </div>
        </div>
        {SkipLink}
      </Card>
    )
  }

  if (current === 'discount50') {
    return (
      <Card className="p-6">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-400" />
          <div className="flex-1">
            <h2 className="text-xl font-bold text-white">Dernière offre : -50% pendant 3 mois</h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Retour au prix plein tarif automatiquement au 4e mois. Valable une seule fois.
            </p>
            <Button onClick={() => accept()} disabled={busy} className="mt-4 w-full">
              {busy ? 'Application…' : "Profiter de l'offre"}
            </Button>
            <Button variant="ghost" onClick={next} disabled={busy} className="mt-2 w-full text-xs">
              Non merci, continuer
            </Button>
          </div>
        </div>
        {SkipLink}
      </Card>
    )
  }

  return null
}
