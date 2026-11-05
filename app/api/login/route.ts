import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { setMemberCookie } from '@/lib/member'
import { PASSWORD_MAX_LENGTH, verifyPassword } from '@/lib/password'
import { checkRateLimits, rateLimited, rateLimitUnavailable } from '@/lib/rate-limit'
import { RequestBodyError, readJsonBody } from '@/lib/request-body'
import { supabaseAdmin } from '@/lib/supabase/admin'

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
})

export async function POST(request: NextRequest) {
  let body: unknown
  try {
    body = await readJsonBody(request, 2 * 1024)
  } catch (error) {
    return NextResponse.json({ ok: false }, { status: error instanceof RequestBodyError ? error.status : 400 })
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 })
  const { email, password } = parsed.data

  try {
    const limit = await checkRateLimits(request, [
      { bucket: 'login:ip', maxRequests: 20, windowSeconds: 10 * 60 },
      { bucket: 'login:email', identity: email, maxRequests: 8, windowSeconds: 15 * 60 },
    ])
    if (!limit.allowed) return rateLimited(limit.retryAfter)
  } catch (error) {
    console.error('[login] Rate-Limit fehlgeschlagen:', error)
    return rateLimitUnavailable()
  }

  const { data: member } = await supabaseAdmin
    .from('members')
    .select('id, is_active, role, password_hash, session_version')
    .ilike('email', email.replace(/[\\%_]/g, '\\$&')) // case-insensitive exact match, no wildcards
    .maybeSingle()

  // Always run scrypt so response time doesn't reveal whether the address is a member.
  const ok = await verifyPassword(password, member?.password_hash ?? DUMMY_HASH)
  if (!ok || !member || !member.is_active || (member.role !== 'outer' && member.role !== 'inner')) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }

  const response = NextResponse.json({ ok: true })
  setMemberCookie(response, member.id, member.session_version)
  return response
}

// Hash of a random throwaway password, only used to equalise timing.
const DUMMY_HASH = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' + 'A'.repeat(86) + '=='
