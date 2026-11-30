// VIDA-LANGUE — GET /api/subscription/retention : échelle anti-résiliation (état + éligibilité)
import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { getAccountCreatedAt, getOfferUsedAt, getActiveSince, getPertesReelles, logRetentionEvent } from '@/lib/stripe/retention'
import { isEligibleForDiscount50, buildLadderSteps, type RetentionStep } from '@purama/retention'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Session expirée. Reconnecte-toi.' }, { status: 401 })
    }

    const { data: sub } = await supabase
      .from('subscriptions')
      .select('plan, status, current_period_end')
      .eq('user_id', user.id)
      .maybeSingle()

    if (!sub || sub.status === 'cancelled') {
      return NextResponse.json({ error: 'Aucun abonnement actif.' }, { status: 404 })
    }

    const [accountCreatedAt, offerUsedAt, activeSince, pertes] = await Promise.all([
      getAccountCreatedAt(user.id),
      getOfferUsedAt(user.id),
      getActiveSince(user.id),
      getPertesReelles(user.id),
    ])

    const eligibility = isEligibleForDiscount50({
      accountCreatedAt: accountCreatedAt ?? new Date(),
      offerUsedAt,
      activeSince,
      now: new Date(),
    })

    // VIDA-LANGUE n'a qu'un seul palier payant (pas de tiers réels) — 'palier' jamais
    // affichée (D01, DECISIONS.md). 'annuel' absente si déjà sur la formule annuelle (build).
    let steps: RetentionStep[] = buildLadderSteps(eligibility.eligible).filter((s) => s !== 'palier')
    if (sub.plan === 'build') {
      steps = steps.filter((s) => s !== 'annuel')
    }

    await logRetentionEvent(user.id, 'pertes', 'viewed')

    return NextResponse.json({
      steps,
      eligibility,
      plan: sub.plan,
      currentPeriodEnd: sub.current_period_end,
      pertes,
    })
  } catch (e) {
    console.error('[subscription/retention:GET]', e)
    return NextResponse.json({ error: 'Erreur inattendue. Réessaie.' }, { status: 500 })
  }
}
