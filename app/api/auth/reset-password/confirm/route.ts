import type { JwtPayload } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { mapSupabaseAuthError } from '@/lib/auth/errors'
import { authErrorResponse } from '@/lib/auth/responses'
import { createClient } from '@/lib/supabase/server'
import { getIssueCode, resetConfirmRequestSchema } from '@/lib/validation/auth'

const RECOVERY_WINDOW_SECONDS = 3600

// A recovery link signs in with amr method "otp"; password logins carry "password".
// Requiring a recent "otp" entry stops a hijacked password session from changing the password.
function cameFromRecentEmailLink(claims: JwtPayload) {
  const cutoff = Math.floor(Date.now() / 1000) - RECOVERY_WINDOW_SECONDS
  return (claims.amr ?? []).some(
    (entry) => typeof entry !== 'string' && entry.method === 'otp' && entry.timestamp >= cutoff
  )
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return authErrorResponse('UNKNOWN_ERROR')
  }

  const parsed = resetConfirmRequestSchema.safeParse(body)
  if (!parsed.success) return authErrorResponse(getIssueCode(parsed.error))

  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims || !cameFromRecentEmailLink(data.claims)) {
    return authErrorResponse('INVALID_RESET_TOKEN')
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) {
    const code = mapSupabaseAuthError(error)
    if (code !== 'SAME_PASSWORD') console.error('[auth] password update failed:', code)
    return authErrorResponse(code)
  }

  await supabase.auth.signOut()
  return NextResponse.json({ success: true })
}
