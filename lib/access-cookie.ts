import { createHmac, timingSafeEqual } from 'crypto'

function sign(payload: string): string {
  return createHmac('sha256', process.env.ACCESS_COOKIE_SECRET!).update(payload).digest('hex')
}

// Cookie = memberId.sessionVersion.hmac. Bumping members.session_version invalidates older cookies.
export function signCookie(memberId: string, version: number): string {
  const payload = `${memberId}.${version}`
  return `${payload}.${sign(payload)}`
}

export function verifyCookie(cookieValue: string): { valid: boolean; memberId: string; version: number } {
  const parts = cookieValue.split('.')
  // Legacy cookies (memberId.hmac) predate session versions and count as version 1.
  const legacy = parts.length === 2
  if (!legacy && parts.length !== 3) return { valid: false, memberId: '', version: 0 }

  const memberId = parts[0]
  const version = legacy ? 1 : Number(parts[1])
  const sig = parts[parts.length - 1]
  const expected = sign(legacy ? memberId : `${memberId}.${parts[1]}`)

  let valid = false
  try {
    valid = Number.isInteger(version) && version > 0 &&
      timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex'))
  } catch {
    valid = false
  }

  return { valid, memberId, version }
}

// Short-lived proof that THIS browser just redeemed a one-time recovery code. Lets the member set a
// new password without the old one; the password itself stays untouched until they actually do.
export function signResetCookie(memberId: string, expiresAtMs: number): string {
  const payload = `${memberId}.${expiresAtMs}`
  return `${payload}.${sign(`reset.${payload}`)}`
}

export function verifyResetCookie(cookieValue: string | undefined, memberId: string, nowMs = Date.now()): boolean {
  const parts = cookieValue?.split('.') ?? []
  if (parts.length !== 3 || parts[0] !== memberId) return false
  const expiresAtMs = Number(parts[1])
  if (!Number.isInteger(expiresAtMs) || expiresAtMs <= nowMs) return false
  try {
    return timingSafeEqual(Buffer.from(parts[2], 'hex'), Buffer.from(sign(`reset.${parts[0]}.${parts[1]}`), 'hex'))
  } catch {
    return false
  }
}
