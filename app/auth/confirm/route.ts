import type { EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { mapSupabaseAuthError } from '@/lib/auth/errors'
import { getSafeNext } from '@/lib/auth/safe-redirect'
import { createClient } from '@/lib/supabase/server'

const OTP_TYPES: readonly EmailOtpType[] = ['recovery', 'email', 'signup', 'email_change']

function isOtpType(value: string | null): value is EmailOtpType {
  return OTP_TYPES.some((type) => type === value)
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type')
  const invalidLink = new URL('/reset-password?error=INVALID_RESET_TOKEN', request.url)

  if (!tokenHash || !isOtpType(type)) return NextResponse.redirect(invalidLink)

  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })

  if (error) {
    console.error('[auth] link verification failed:', mapSupabaseAuthError(error))
    return NextResponse.redirect(invalidLink)
  }

  return NextResponse.redirect(new URL(getSafeNext(searchParams.get('next')), request.url))
}
