'use client'

import Link from 'next/link'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import { formatDate } from '@/lib/utils'
import PasswordChangeForm from './PasswordChangeForm'

interface SecurityTabProps {
  user: {
    email?: string
    created_at?: string
    app_metadata?: { provider?: string }
  }
}

export default function SecurityTab({ user }: SecurityTabProps) {
  return (
    <div className="flex flex-col gap-4" data-testid="security-tab">
      <Card className="p-6">
        <h2 className="mb-4 font-semibold text-[var(--text-primary)]">Mot de passe</h2>
        <PasswordChangeForm />
      </Card>

      <Card className="p-6">
        <h2 className="mb-4 font-semibold text-[var(--text-primary)]">Session active</h2>
        <div className="flex flex-col gap-1 rounded-xl bg-white/5 p-4 text-sm">
          <p className="text-[var(--text-primary)]">Email : {user?.email}</p>
          <p className="text-[var(--text-muted)]">
            Cree le : {user?.created_at ? formatDate(user.created_at) : '—'}
          </p>
          <p className="text-[var(--text-muted)]">
            Fournisseur : {user?.app_metadata?.provider ?? 'email'}
          </p>
        </div>
      </Card>

      <Card className="p-6 border border-red-500/20">
        <h2 className="mb-2 font-semibold text-red-400">Zone de danger</h2>
        <p className="mb-4 text-sm text-[var(--text-secondary)]">
          La suppression de ton compte est irreversible. Gere-la depuis la page « Ma memoire ».
        </p>
        <Link href="/dashboard/ma-memoire">
          <Button variant="danger" data-testid="delete-account-link">
            Supprimer mon compte
          </Button>
        </Link>
      </Card>
    </div>
  )
}
