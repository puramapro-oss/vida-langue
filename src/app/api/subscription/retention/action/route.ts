// VIDA-LANGUE — POST /api/subscription/retention/action : exécute une étape de l'échelle
// (pause, annuel, discount50). L'étape "feedback" reste gérée par /api/subscription/cancel
// (déjà interne, cancel_at_period_end posé + prime wallet gérée) — logRetentionEvent est
// appelé côté client juste après ce call existant, pas dupliqué ici.
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { pauseSubscription, applyAnnualDiscount, applyDiscount50Coupon } from '@/lib/stripe/retention'

const schema = z.discriminatedUnion('step', [
  z.object({ step: z.literal('pause'), months: z.union([z.literal(1), z.literal(2), z.literal(3)]) }),
  z.object({ step: z.literal('annuel') }),
  z.object({ step: z.literal('discount50') }),
])

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Session expirée. Reconnecte-toi.' }, { status: 401 })
    }

    const body = await req.json().catch(() => null)
    const parsed = schema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 })
    }

    const result = await (async () => {
      switch (parsed.data.step) {
        case 'pause':
          return pauseSubscription(user.id, parsed.data.months)
        case 'annuel':
          return applyAnnualDiscount(user.id)
        case 'discount50':
          return applyDiscount50Coupon(user.id)
      }
    })()

    return NextResponse.json(result, { status: result.ok ? 200 : 409 })
  } catch (e) {
    console.error('[subscription/retention/action:POST]', e)
    return NextResponse.json({ error: 'Impossible d\'appliquer cette action. Réessaie.' }, { status: 500 })
  }
}
