// VIDA-LANGUE — adapter de l'échelle anti-résiliation (RETENTION-BRIEF.md, MOULE-RETENTION.md §1).
// Pilote #7 (après NIDRA, JURISPURAMA, SUTRA, AROGYA, RITA, DRISHTI).
//
// VIDA-LANGUE n'a qu'UN SEUL palier payant (mensuel/annuel, pas de tiers essential/pro/max
// réels malgré le type PlanTier hérité d'Akasha — cf src/lib/stripe-prices.ts) : `palier`
// est donc absent de l'échelle, jamais un palier inventé (documenté DECISIONS.md D01).
//
// ⚠️ Le flow existant (CancellationWizard, étape "offer") proposait "half_lifetime" —
// -50% À VIE, sans condition d'éligibilité, sans verrou anti-rejeu — ce N'EST PAS l'offre
// -50%x3 mois de la décision gravée. `half_lifetime` reste vendu tel quel sur /pricing en
// tant que plan "Membre Fondateur" (décision business antérieure, hors mandat de ce
// chantier, non touché) — mais il est retiré du flow de résiliation, remplacé par la vraie
// offre -50%x3 réutilisant le coupon Stripe partagé de l'écosystème (D02).
import 'server-only'

import { createServiceClient } from '@/lib/supabase'
import { getStripe } from '@/lib/stripe'
import { VIDA_PRICE_YEARLY } from '@/lib/stripe-prices'
import type { RetentionStep } from '@purama/retention'

type Service = ReturnType<typeof createServiceClient>

export interface RetentionActionResult {
  ok: boolean
  message: string
}

export interface PertesReelles {
  /** Filleuls réels au statut 'subscribed' (vida_langue.referrals, referrer_id = user). */
  filleulsActifs: number
  /** Gains cumulés de parrainage en centimes (referrer_earning_cents), jamais un chiffre inventé. */
  gainsParrainageCents: number
}

async function getSubscriptionRow(service: Service, userId: string) {
  const { data } = await service
    .from('subscriptions')
    .select('id, plan, status, stripe_subscription_id, started_at, current_period_end, cancel_at_period_end')
    .eq('user_id', userId)
    .maybeSingle()
  return data as {
    id: string
    plan: string
    status: string
    stripe_subscription_id: string | null
    started_at: string | null
    current_period_end: string | null
    cancel_at_period_end: boolean | null
  } | null
}

/** Date de création du compte — auth.users.created_at (admin GoTrue, source unique). */
export async function getAccountCreatedAt(userId: string): Promise<Date | null> {
  const service = createServiceClient()
  const { data, error } = await service.auth.admin.getUserById(userId)
  if (error || !data.user) return null
  return new Date(data.user.created_at)
}

/** Dernière application de l'offre -50%x3 (vida_langue.promo_codes_log, code SAVE50), ou null. */
export async function getOfferUsedAt(userId: string): Promise<Date | null> {
  const service = createServiceClient()
  const { data } = await service
    .from('promo_codes_log')
    .select('applied_at')
    .eq('user_id', userId)
    .eq('code', 'SAVE50')
    .maybeSingle()
  return data?.applied_at ? new Date(data.applied_at) : null
}

/** Début de l'abonnement payant actif — `started_at` de la ligne subscriptions (posée à la
 * création, jamais réécrite par les renouvellements, cf api/subscription/cancel/route.ts). */
export async function getActiveSince(userId: string): Promise<Date | null> {
  const service = createServiceClient()
  const sub = await getSubscriptionRow(service, userId)
  return sub?.started_at ? new Date(sub.started_at) : null
}

/** Étape 1 — pertes réelles. Filleuls + gains de parrainage réels, jamais un chiffre inventé. */
export async function getPertesReelles(userId: string): Promise<PertesReelles> {
  const service = createServiceClient()
  const { data } = await service
    .from('referrals')
    .select('status, referrer_earning_cents')
    .eq('referrer_id', userId)

  const rows = data ?? []
  return {
    filleulsActifs: rows.filter((r) => r.status === 'subscribed').length,
    gainsParrainageCents: rows.reduce((sum, r) => sum + (r.referrer_earning_cents ?? 0), 0),
  }
}

async function logRetentionEvent(userId: string, step: RetentionStep, action: 'viewed' | 'accepted' | 'declined', metadata: Record<string, unknown> = {}): Promise<void> {
  const service = createServiceClient()
  await service.from('retention_events').insert({ user_id: userId, step, action, metadata })
}

/** Étape 2 — pause_collection 1/2/3 mois. Zéro prélèvement, tout est conservé. */
export async function pauseSubscription(userId: string, months: 1 | 2 | 3): Promise<RetentionActionResult> {
  const service = createServiceClient()
  const sub = await getSubscriptionRow(service, userId)
  if (!sub?.stripe_subscription_id) return { ok: false, message: 'Aucun abonnement actif à mettre en pause.' }

  const resumesAt = Math.floor(Date.now() / 1000) + months * 30 * 24 * 3600
  await getStripe().subscriptions.update(sub.stripe_subscription_id, {
    pause_collection: { behavior: 'void', resumes_at: resumesAt },
  })
  await logRetentionEvent(userId, 'pause', 'accepted', { months })

  return { ok: true, message: `Abonnement en pause pour ${months} mois. Aucun prélèvement, tout est conservé.` }
}

/** Étape 4 — bascule vers le prix annuel -30% déjà gravé (108€/an vs 12,90€/mois × 12 =
 * 154,80€/an, cf src/lib/stripe-prices.ts). Seule formule alternative réelle (pas de tiers). */
export async function applyAnnualDiscount(userId: string): Promise<RetentionActionResult> {
  const service = createServiceClient()
  const sub = await getSubscriptionRow(service, userId)
  if (!sub?.stripe_subscription_id) return { ok: false, message: 'Aucun abonnement actif à modifier.' }
  if (sub.plan === 'build') return { ok: false, message: 'Vous êtes déjà sur la formule annuelle.' }

  const stripeSub = await getStripe().subscriptions.retrieve(sub.stripe_subscription_id)
  const item = stripeSub.items.data[0]

  await getStripe().subscriptions.update(sub.stripe_subscription_id, {
    items: [{ id: item.id, price: VIDA_PRICE_YEARLY }],
    proration_behavior: 'none',
    metadata: { ...stripeSub.metadata, plan: 'build' },
  })
  await service.from('subscriptions').update({ plan: 'build' }).eq('id', sub.id)
  await logRetentionEvent(userId, 'annuel', 'accepted')

  return { ok: true, message: 'Formule annuelle activée — 108€/an au lieu de 154,80€, votre compte est conservé.' }
}

/** Étape 5 — coupon -50%x3 mois. Verrou anti-doublon = insert unique AVANT tout appel
 * Stripe (idx_promo_codes_save50_once), jamais un simple check metadata seul (racy).
 * Réutilise le coupon Stripe SAVE50 réel déjà créé pour l'écosystème (WEw79rus, 50%/3 mois
 * repeating — vérifié `stripe.coupons.retrieve`) plutôt que d'en dupliquer un. NE remplace
 * PAS le plan "half_lifetime" (-50% à vie, vendu séparément sur /pricing, D02 ci-dessus). */
const SAVE50_COUPON_ID = 'WEw79rus'

export async function applyDiscount50Coupon(userId: string): Promise<RetentionActionResult> {
  const service = createServiceClient()
  const sub = await getSubscriptionRow(service, userId)
  if (!sub?.stripe_subscription_id) return { ok: false, message: 'Aucun abonnement actif éligible.' }

  const lock = await service
    .from('promo_codes_log')
    .insert({ user_id: userId, code: 'SAVE50', stripe_coupon_id: SAVE50_COUPON_ID, discount_pct: 50, context: 'retention' })
    .select('id')
    .single()

  if (lock.error) {
    return { ok: false, message: 'Vous avez déjà profité de cette offre. Gérez votre abonnement depuis le portail de facturation.' }
  }

  try {
    await getStripe().subscriptions.update(sub.stripe_subscription_id, { discounts: [{ coupon: SAVE50_COUPON_ID }] })
  } catch (err) {
    await service.from('promo_codes_log').delete().eq('id', lock.data!.id)
    throw err
  }

  await logRetentionEvent(userId, 'discount50', 'accepted')
  return { ok: true, message: 'Offre appliquée — votre prochain prélèvement sera à -50% pendant 3 mois.' }
}

// Étape 6 (feedback + cancel_at_period_end interne) : déjà gérée par
// /api/subscription/cancel/route.ts (préexistant, réel, pas une délégation Portal) — le
// logRetentionEvent('feedback', ...) est appelé directement là-bas, pas dupliqué ici.

export { logRetentionEvent }
