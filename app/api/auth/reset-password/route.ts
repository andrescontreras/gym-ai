import { NextResponse } from 'next/server'
import { authErrorResponse } from '@/lib/auth/responses'
import { createClient } from '@/lib/supabase/server'
import { getIssueCode, resetRequestSchema } from '@/lib/validation/auth'

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return authErrorResponse('UNKNOWN_ERROR')
  }

  const parsed = resetRequestSchema.safeParse(body)
  if (!parsed.success) return authErrorResponse(getIssueCode(parsed.error))

  const supabase = await createClient()
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${new URL(request.url).origin}/auth/confirm`,
  })

  // Only the IP-wide limit may surface. Per-address throttling (over_email_send_rate_limit)
  // fires only for registered emails, so reporting it would reveal which addresses exist.
  if (error?.code === 'over_request_rate_limit') return authErrorResponse('RATE_LIMIT_EXCEEDED')
  if (error) console.error('[auth] reset request failed:', error.code ?? error.status)

  return NextResponse.json({ success: true })
}
