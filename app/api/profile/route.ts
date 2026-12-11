import { NextResponse } from 'next/server'
import { z } from 'zod'
import { authErrorResponse } from '@/lib/auth/responses'
import { getCurrentUser } from '@/lib/supabase/auth'
import { getUserProfile, updateUserProfile } from '@/lib/supabase/profile'
import { createClient } from '@/lib/supabase/server'
import { getIssueCode, nameSchema } from '@/lib/validation/auth'

const profileUpdateSchema = z
  .object({ name: nameSchema, units: z.enum(['kg', 'lb']).optional() })
  .refine((data) => data.name !== undefined || data.units !== undefined)

function profileNotFound() {
  return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
}

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return authErrorResponse('UNAUTHORIZED')

  const supabase = await createClient()
  const profile = await getUserProfile(supabase, user.id)
  if (!profile) return profileNotFound()

  return NextResponse.json({ ...profile, emailVerified: user.emailVerified })
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser()
  if (!user) return authErrorResponse('UNAUTHORIZED')

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return authErrorResponse('UNKNOWN_ERROR')
  }

  const parsed = profileUpdateSchema.safeParse(body)
  if (!parsed.success) {
    if (getIssueCode(parsed.error) === 'INVALID_NAME') return authErrorResponse('INVALID_NAME')
    return NextResponse.json({ error: 'Invalid profile update' }, { status: 422 })
  }

  const supabase = await createClient()
  const profile = await updateUserProfile(supabase, user.id, parsed.data)
  if (!profile) return profileNotFound()

  return NextResponse.json({ ...profile, emailVerified: user.emailVerified })
}
