import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { sendMemberAccessReminder } from '@/lib/email'
import { generateAccessToken } from '@/lib/member'
import { RequestBodyError, readJsonBody } from '@/lib/request-body'
import { checkRateLimits, rateLimitUnavailable } from '@/lib/rate-limit'

const schema = z.object({
  email: z.string().email().max(200),
})

export async function POST(request: NextRequest) {
  try {
    const limit = await checkRateLimits(request, [
      { bucket: 'recover:ip', maxRequests: 10, windowSeconds: 60 * 60 },
    ])
    if (!limit.allowed) return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[recover-access] Rate-Limit fehlgeschlagen:', error)
    return rateLimitUnavailable()
  }

  let body: unknown
  try {
    body = await readJsonBody(request, 2 * 1024)
  } catch (error) {
    if (error instanceof RequestBodyError && error.status === 413) {
      return NextResponse.json({ ok: true }, { status: 413 })
    }
    body = null
  }
  const parsed = schema.safeParse(body)

  // Immer dieselbe Antwort — auch bei ungültiger Eingabe. Sonst ließe sich über
  // die Fehlermeldungen herausfinden, welche Adressen Mitglieder sind.
  const ok = NextResponse.json({ ok: true })
  if (!parsed.success) return ok

  const email = parsed.data.email.toLowerCase().trim()
  try {
    const limit = await checkRateLimits(request, [
      { bucket: 'recover:email', identity: email, maxRequests: 3, windowSeconds: 60 * 60 },
    ])
    if (!limit.allowed) return ok
  } catch (error) {
    console.error('[recover-access] Ziel-Rate-Limit fehlgeschlagen:', error)
    return rateLimitUnavailable()
  }

  const { data: member } = await supabaseAdmin
    .from('members')
    .select('id, name, email, role, access_token, is_active, password_hash')
    .ilike('email', email.replace(/[\\%_]/g, '\\$&')) // case-insensitive exact match, no wildcards
    .single()

  // Kein Mitglied, deaktiviert oder ohne Archivzugang: still aussteigen.
  if (
    !member ||
    !member.is_active ||
    (member.role !== 'outer' && member.role !== 'inner')
  ) {
    return ok
  }

  // Members with a password get a fresh one-time code (their mailed code was rotated away when the
  // password was set). Overwriting it doesn't lock anyone out: the password keeps working.
  let accessToken = member.access_token
  let expiresInMinutes: number | undefined
  if (member.password_hash) {
    accessToken = generateAccessToken()
    expiresInMinutes = 30
    const { error } = await supabaseAdmin
      .from('members')
      .update({ access_token: accessToken, access_token_expires_at: new Date(Date.now() + expiresInMinutes * 60_000).toISOString() })
      .eq('id', member.id)
    if (error) {
      console.error('[recover-access] Einmal-Code konnte nicht gespeichert werden:', error.message)
      return ok
    }
  }

  await sendMemberAccessReminder({
    name: member.name,
    email: member.email,
    accessToken,
    expiresInMinutes,
  }).catch((e) =>
    console.error('[recover-access] Mail fehlgeschlagen:', e?.message ?? e)
  )

  return ok
}
