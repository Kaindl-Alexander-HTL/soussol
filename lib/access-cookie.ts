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
