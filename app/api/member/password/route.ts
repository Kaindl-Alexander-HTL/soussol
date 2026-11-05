import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { generateAccessToken, getCurrentMember, hasArchiveAccess, setMemberCookie } from '@/lib/member'
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, hashPassword } from '@/lib/password'
import { checkRateLimits, rateLimited, rateLimitUnavailable } from '@/lib/rate-limit'
import { RequestBodyError, readJsonBody } from '@/lib/request-body'
import { supabaseAdmin } from '@/lib/supabase/admin'

const schema = z.object({ password: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH) })

export async function POST(request: NextRequest) {
  const member = await getCurrentMember()
  if (!hasArchiveAccess(member)) return NextResponse.json({ error: 'Nicht eingeloggt.' }, { status: 401 })

  try {
    const limit = await checkRateLimits(request, [
      { bucket: 'set-password:member', identity: member!.id, maxRequests: 10, windowSeconds: 60 * 60 },
    ])
    if (!limit.allowed) return rateLimited(limit.retryAfter)
  } catch (error) {
    console.error('[set-password] Rate-Limit fehlgeschlagen:', error)
    return rateLimitUnavailable()
  }

  let body: unknown
  try {
    body = await readJsonBody(request, 2 * 1024)
  } catch (error) {
    return NextResponse.json({ error: 'Ungültige Anfrage.' }, { status: error instanceof RequestBodyError ? error.status : 400 })
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: `Mindestens ${PASSWORD_MIN_LENGTH} Zeichen.` }, { status: 400 })
  }

  const { data: current } = await supabaseAdmin.from('members').select('session_version').eq('id', member!.id).single()
  const sessionVersion = (current?.session_version ?? 1) + 1

  // New password: the mailed code dies (rotated to an unknown value) and all other devices are logged out.
  const { error } = await supabaseAdmin
    .from('members')
    .update({
      password_hash: await hashPassword(parsed.data.password),
      access_token: generateAccessToken(),
      access_token_expires_at: null,
      session_version: sessionVersion,
    })
    .eq('id', member!.id)
  if (error) {
    console.error('[set-password] Speichern fehlgeschlagen:', error.message)
    return NextResponse.json({ error: 'Passwort konnte nicht gespeichert werden.' }, { status: 500 })
  }

  const response = NextResponse.json({ ok: true })
  setMemberCookie(response, member!.id, sessionVersion)
  return response
}
