import 'server-only'
import { randomBytes } from 'crypto'
import { cookies } from 'next/headers'
import type { NextResponse } from 'next/server'
import { signCookie, signResetCookie, verifyCookie } from '@/lib/access-cookie'
import { supabaseAdmin } from '@/lib/supabase/admin'
import type { MemberRole } from '@/lib/types'

export type CurrentMember = { id: string; name: string; email: string; role: MemberRole }

const TOKEN_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

// 32 Zeichen aus [A-Za-z0-9]. Nicht als kryptografisches Schlüsselmaterial gedacht,
// sondern als praktisch unerratbarer Zugangs-Token; die unique-Constraint fängt
// theoretische Kollisionen ab.
export function generateAccessToken(): string {
  const bytes = randomBytes(32)
  let token = ''
  for (let i = 0; i < bytes.length; i++) {
    token += TOKEN_ALPHABET[bytes[i] % TOKEN_ALPHABET.length]
  }
  return token
}

export async function getCurrentMember(): Promise<CurrentMember | null> {
  const cookieStore = await cookies()
  const cookieValue = cookieStore.get('sous_pass')?.value
  if (!cookieValue) return null

  const { valid, memberId, version } = verifyCookie(cookieValue)
  if (!valid || !memberId) return null

  const { data } = await supabaseAdmin
    .from('members')
    .select('id, name, email, role, is_active, session_version')
    .eq('id', memberId)
    .single()

  // Older session version = logged out by a password change on another device.
  if (!data || !data.is_active || data.session_version !== version) return null

  return { id: data.id, name: data.name, email: data.email, role: data.role as MemberRole }
}

export function hasArchiveAccess(member: CurrentMember | null): boolean {
  return member !== null && (member.role === 'outer' || member.role === 'inner')
}

export async function getArchiveClient() {
  return hasArchiveAccess(await getCurrentMember()) ? supabaseAdmin : null
}

export function setMemberCookie(response: NextResponse, memberId: string, sessionVersion: number) {
  const expires = new Date()
  expires.setFullYear(expires.getFullYear() + 1)
  response.cookies.set('sous_pass', signCookie(memberId, sessionVersion), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires,
  })
}

// Shared by the mailed link (/api/enter) and the code form (/api/verify-code).
// One-time recovery codes are burned on use (POST only, see /api/enter) and log out every other
// device. The password stays as it is; the caller hands this browser a reset cookie so it may set a
// new one without knowing the old.
export async function memberForAccessToken(
  token: string,
): Promise<{ id: string; sessionVersion: number; needsPassword: boolean; recovery: boolean } | null> {
  const { data: member } = await supabaseAdmin
    .from('members')
    .select('id, is_active, role, password_hash, access_token_expires_at, session_version')
    .eq('access_token', token)
    .single()

  if (!member || !member.is_active || (member.role !== 'outer' && member.role !== 'inner')) return null

  const oneTime = member.access_token_expires_at !== null
  if (oneTime) {
    if (new Date(member.access_token_expires_at) <= new Date()) return null
    const { data: burned } = await supabaseAdmin
      .from('members')
      .update({ access_token: generateAccessToken(), access_token_expires_at: null, session_version: member.session_version + 1 })
      .eq('id', member.id)
      .eq('access_token', token) // only one request can burn it
      .select('id')
      .maybeSingle()
    if (!burned) return null
  }

  return {
    id: member.id,
    sessionVersion: oneTime ? member.session_version + 1 : member.session_version,
    needsPassword: oneTime || !member.password_hash,
    recovery: oneTime,
  }
}

export const RESET_COOKIE = 'sous_reset'

export function setResetCookie(response: NextResponse, memberId: string) {
  const expiresAtMs = Date.now() + 15 * 60_000
  response.cookies.set(RESET_COOKIE, signResetCookie(memberId, expiresAtMs), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    expires: new Date(expiresAtMs),
  })
}
