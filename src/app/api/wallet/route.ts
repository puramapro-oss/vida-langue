import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import {
  fingerprintValue,
  isValidIbanFormat,
  checkFingerprintUniqueness,
  computeTrustTier,
} from '@purama/antifraud'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { db: { schema: 'vida_langue' } }
)

export async function GET(request: NextRequest) {
  const supabaseAuth = await createServerSupabaseClient()
  const { data: { user } } = await supabaseAuth.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Non authentifie' }, { status: 401 })
  }
  const userId = user.id

  const [{ data: wallet }, { data: transactions }, { data: withdrawals }] = await Promise.all([
    supabase.from('wallets').select('*').eq('user_id', userId).single(),
    supabase.from('wallet_transactions').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(50),
    supabase.from('withdrawals').select('*').eq('user_id', userId).order('requested_at', { ascending: false }),
  ])

  return NextResponse.json({
    balance: wallet?.balance ?? 0,
    total_earned: wallet?.total_earned ?? 0,
    transactions: transactions ?? [],
    withdrawals: withdrawals ?? [],
  })
}

export async function POST(request: NextRequest) {
  try {
    const supabaseAuth = await createServerSupabaseClient()
    const { data: { user } } = await supabaseAuth.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Non authentifie' }, { status: 401 })
    }
    const user_id = user.id

    const { amount, iban } = await request.json()
    if (!amount || !iban) {
      return NextResponse.json({ error: 'Parametres manquants' }, { status: 400 })
    }

    if (amount < 5) {
      return NextResponse.json({ error: 'Montant minimum : 5 EUR' }, { status: 400 })
    }

    // Antifraud : validation + empreinte IBAN
    const normalizedIban = iban.replace(/\s/g, '').toUpperCase()
    if (!isValidIbanFormat(normalizedIban)) {
      return NextResponse.json(
        { error: 'Format IBAN invalide. Exemple valide : FR76 1234 5678 9012 3456 7890 123' },
        { status: 400 },
      )
    }

    const ibanFingerprint = fingerprintValue(normalizedIban)

    // Vérifier unicité IBAN (1 IBAN = 1 compte)
    const { data: existingFingerprints } = await supabase
      .from('iban_fingerprints')
      .select('user_id, fingerprint')

    const ownFingerprint = (existingFingerprints ?? []).find((fp) => fp.user_id === user_id)?.fingerprint

    const uniquenessCheck = checkFingerprintUniqueness(
      ibanFingerprint,
      (existingFingerprints ?? []).map((fp) => fp.fingerprint),
      ownFingerprint,
    )

    if (!uniquenessCheck.unique) {
      return NextResponse.json(
        {
          error:
            "Cet IBAN est déjà utilisé par un autre compte. Contacte le support si tu penses qu'il s'agit d'une erreur.",
          reason: 'iban_already_used',
          conflictCount: uniquenessCheck.conflictCount,
        },
        { status: 403 },
      )
    }

    // Enregistrer l'empreinte si nouveau
    if (!ownFingerprint) {
      await supabase.from('iban_fingerprints').insert({
        user_id,
        fingerprint: ibanFingerprint,
      })
    } else if (ownFingerprint === ibanFingerprint) {
      await supabase
        .from('iban_fingerprints')
        .update({ last_used_at: new Date().toISOString() })
        .eq('user_id', user_id)
        .eq('fingerprint', ibanFingerprint)
    }

    // Check balance
    const { data: wallet } = await supabase.from('wallets').select('balance').eq('user_id', user_id).single()
    if (!wallet || Number(wallet.balance) < amount) {
      return NextResponse.json({ error: 'Solde insuffisant' }, { status: 400 })
    }

    // Antifraud : palier de confiance (plafond de retrait)
    const { data: profile } = await supabase
      .from('profiles')
      .select('phone_number, phone_verified_at')
      .eq('id', user_id)
      .maybeSingle()

    const { data: connectAccount } = await supabase
      .from('stripe_connect_accounts')
      .select('kyc_status')
      .eq('user_id', user_id)
      .maybeSingle()

    const phoneStatus = profile?.phone_verified_at
      ? ('verified' as const)
      : profile?.phone_number
        ? ('pending_otp' as const)
        : ('unverified' as const)

    const trustTier = computeTrustTier({
      phoneVerificationStatus: phoneStatus,
      kycStatus: (connectAccount?.kyc_status as 'verified' | 'pending' | 'rejected' | 'not_started') ?? 'not_started',
      ibanUnique: uniquenessCheck.unique,
      livenessVerified: false, // Aucun provider liveness câblé — palier 3 hors d'atteinte pour l'instant.
      hasActiveCollusionFlag: false, // Collusion vérifiée côté crédit commission, pas encore relue ici avant retrait.
    })

    const capEuros = trustTier.withdrawalCapEuros ?? Number.POSITIVE_INFINITY

    if (amount > capEuros) {
      return NextResponse.json(
        {
          error: `Ton palier de confiance actuel (${trustTier.tier}) limite les retraits à ${capEuros}€/jour. Pour augmenter cette limite : ${trustTier.nextTierRequirements.join(', ')}.`,
          reason: 'withdrawal_cap_exceeded',
          tier: trustTier.tier,
          capEuros,
          requirements: trustTier.nextTierRequirements,
        },
        { status: 403 },
      )
    }

    // Create withdrawal
    const { error } = await supabase.from('withdrawals').insert({
      user_id,
      amount,
      iban,
      status: 'pending',
    })

    if (error) {
      return NextResponse.json({ error: 'Erreur lors de la demande' }, { status: 500 })
    }

    // Debit wallet
    await supabase.from('wallets').update({
      balance: Number(wallet.balance) - amount,
    }).eq('user_id', user_id)

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Requete invalide' }, { status: 400 })
  }
}
