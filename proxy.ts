import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { verifyCookie } from '@/lib/access-cookie'

const MEMBER_ONLY = /^\/passwort(\/|$)/

export async function proxy(request: NextRequest) {
  if (MEMBER_ONLY.test(request.nextUrl.pathname)) {
    const cookieValue = request.cookies.get('sous_pass')?.value
    if (!cookieValue || !verifyCookie(cookieValue).valid) {
      const next = encodeURIComponent(request.nextUrl.pathname)
      return NextResponse.redirect(new URL(`/enter?next=${next}`, request.url))
    }
  }
  // These endpoints authenticate readers independently using the membership cookie.
  if (request.nextUrl.pathname.startsWith('/api/archive-media/')) return NextResponse.next()
  return refreshAdminSession(request)
}

// Server Components can't write cookies, so without this a Supabase (admin) session that expires
// (access token: 1 h) gets refreshed in a page, the rotated refresh token is never saved, and the
// next request is logged out. Refreshing here writes the new tokens to request and response.
async function refreshAdminSession(request: NextRequest) {
  // Only visitors with a Supabase auth cookie pay for this.
  if (!request.cookies.getAll().some(({ name }) => name.startsWith('sb-'))) return NextResponse.next()

  let response = NextResponse.next({ request })
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })
  // Refreshes an expired session and validates the token; the result itself is not needed here.
  await supabase.auth.getClaims()
  return response
}

export const config = {
  // Everything except static assets.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)'],
}
