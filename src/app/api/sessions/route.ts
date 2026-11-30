import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase'
import { normalizeSessionLog, type SessionMode } from '@/lib/journey-continuity'
import { getRequestUser } from '@/lib/request-user'

export const runtime = 'nodejs'

const XP_PER_MODE: Record<SessionMode, number> = {
  neuroflow: 25,
  holotalk: 15,
  phonetic: 10,
  sleep: 8,
  hypno: 20,
  reality: 18,
  group: 30,
  spiritual: 12,
}

export async function POST(req: NextRequest) {
  try {
    const user = await getRequestUser(req)
    if (!user) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })

    const body = await req.json().catch(() => null) as {
      fluency_score?: number
      flow_state_percent?: number
    } | null
    const normalized = normalizeSessionLog(body)
    if ('error' in normalized) {
      return NextResponse.json({ error: normalized.error }, { status: 400 })
    }
    const { mode, language } = normalized
    const duration = normalized.duration_seconds
    const wordsLearned = normalized.words_learned

    const xp = XP_PER_MODE[mode]
    const service = createServiceClient()

    const { data: session, error: sessionErr } = await service
      .from('sessions')
      .insert({
        user_id: user.id,
        language,
        mode,
        duration_seconds: duration,
        xp_earned: xp,
        words_learned: wordsLearned,
        fluency_score: body?.fluency_score ?? null,
        flow_state_percent: body?.flow_state_percent ?? null,
      })
      .select('id, xp_earned')
      .single()

    const storedXp = typeof session?.xp_earned === 'number' ? session.xp_earned : Number.NaN
    if (sessionErr || !session?.id || !Number.isFinite(storedXp)) {
      return NextResponse.json({ error: 'VEDA n\'a pas pu graver la session' }, { status: 500 })
    }

    try {
      const { data: profile } = await service
        .from('profiles')
        .select('xp, total_xp, vida_energy')
        .eq('id', user.id)
        .single()

      if (profile) {
        await service
          .from('profiles')
          .update({
            xp: (profile.xp ?? 0) + storedXp,
            total_xp: (profile.total_xp ?? 0) + storedXp,
            vida_energy: Math.min(100, (profile.vida_energy ?? 100) + 1),
            updated_at: new Date().toISOString(),
          })
          .eq('id', user.id)
      }

      const { data: thread } = await service
        .from('life_thread')
        .select('total_actions')
        .eq('user_id', user.id)
        .maybeSingle()

      if (thread) {
        await service
          .from('life_thread')
          .update({
            total_actions: (thread.total_actions ?? 0) + 1,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', user.id)
      }
    } catch {
      // The session row is the confirmed progress. A counter miss does not erase it.
    }

    return NextResponse.json({
      ok: true,
      session_id: session.id,
      xp_earned: storedXp,
    })
  } catch {
    return NextResponse.json({ error: 'VEDA n\'a pas pu graver la session' }, { status: 500 })
  }
}
