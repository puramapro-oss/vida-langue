import { createClient } from '@supabase/supabase-js'
import { createServerSupabaseClient } from '@/lib/supabase-server'
import { bearerToken } from '@/lib/journey-continuity'
import type { User } from '@supabase/supabase-js'

type HeaderSource = { headers: { get(name: string): string | null } }

/**
 * Same Supabase user as the web cookie session.
 * Mobile sends the access token it already holds; this does not create an account.
 */
export async function getRequestUser(req: HeaderSource): Promise<User | null> {
  const cookieClient = await createServerSupabaseClient()
  const { data: cookieData } = await cookieClient.auth.getUser()
  if (cookieData.user) return cookieData.user

  const token = bearerToken(req.headers.get('authorization'))
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!token || !url || !anon) return null

  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data } = await client.auth.getUser(token)
  return data.user ?? null
}
