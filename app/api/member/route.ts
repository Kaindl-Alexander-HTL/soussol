import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'
import { PASSWORD_MAX_LENGTH, verifyPassword } from '@/lib/password'
import { checkRateLimits, rateLimited, rateLimitUnavailable } from '@/lib/rate-limit'
import { releaseMemberCheckouts } from '@/lib/release-checkout'
import { RequestBodyError, readJsonBody } from '@/lib/request-body'
import { supabaseAdmin } from '@/lib/supabase/admin'

const schema = z.object({ password: z.string().max(PASSWORD_MAX_LENGTH).optional() })

// The member deletes their own account: profile, application and event sign-ups. Paid orders stay
// (bookkeeping, and they still have to be picked up); the database drops their link to the member.
export async function DELETE(request: NextRequest) {
  const member = await getCurrentMember()
  if (!member || !hasArchiveAccess(member)) return NextResponse.json({ error: 'Please log in again.' }, { status: 401 })

  try {
    const limit = await checkRateLimits(request, [
      { bucket: 'delete-account:member', identity: member.id, maxRequests: 10, windowSeconds: 60 * 60 },
    ])
    if (!limit.allowed) return rateLimited(limit.retryAfter)
  } catch (error) {
    console.error('[delete-account] Rate-Limit fehlgeschlagen:', error)
    return rateLimitUnavailable()
  }

  let body: unknown
  try {
    body = await readJsonBody(request, 2 * 1024)
  } catch (error) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: error instanceof RequestBodyError ? error.status : 400 })
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })

  const { data: current, error: readError } = await supabaseAdmin.from('members').select('password_hash').eq('id', member.id).single()
  if (readError) return NextResponse.json({ error: 'Could not delete your account.' }, { status: 500 })
  if (current.password_hash && !(await verifyPassword(parsed.data.password ?? '', current.password_hash))) {
    return NextResponse.json({ error: 'Password is incorrect.' }, { status: 403 })
  }

  await releaseMemberCheckouts(member.id)

  // The member row goes last: if anything before it fails, the member can still log in and retry.
  const email = member.email.replace(/[\\%_]/g, '\\$&') // case-insensitive exact match, no wildcards
  for (const remove of [
    () => supabaseAdmin.from('registrations').delete().ilike('email', email),
    () => supabaseAdmin.from('applications').delete().ilike('email', email),
    () => supabaseAdmin.from('members').delete().eq('id', member.id),
  ]) {
    const { error } = await remove()
    if (error) {
      console.error('[delete-account] Failed:', error.message)
      return NextResponse.json({ error: 'Could not delete your account.' }, { status: 500 })
    }
  }

  const response = NextResponse.json({ ok: true })
  response.cookies.delete('sous_pass')
  return response
}
