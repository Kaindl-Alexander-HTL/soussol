import { NextRequest, NextResponse } from 'next/server'
import { memberForAccessToken, setMemberCookie } from '@/lib/member'
import { checkRateLimits, rateLimited, rateLimitUnavailable } from '@/lib/rate-limit'

export async function GET(request: NextRequest) {
  try {
    const limit = await checkRateLimits(request, [
      { bucket: 'enter:ip', maxRequests: 30, windowSeconds: 10 * 60 },
    ])
    if (!limit.allowed) return rateLimited(limit.retryAfter)
  } catch (error) {
    console.error('[enter] Rate-Limit fehlgeschlagen:', error)
    return rateLimitUnavailable()
  }

  const token = request.nextUrl.searchParams.get('token')
  const origin = request.nextUrl.origin

  if (!token) {
    return NextResponse.redirect(new URL('/enter', origin))
  }

  const member = await memberForAccessToken(token)
  if (!member) return NextResponse.redirect(new URL('/enter', origin))

  const response = NextResponse.redirect(new URL(member.needsPassword ? '/passwort' : '/archive', origin))
  setMemberCookie(response, member.id, member.sessionVersion)
  return response
}
