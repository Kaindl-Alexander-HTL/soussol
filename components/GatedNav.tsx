'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { MemberMenu } from '@/components/MemberMenu'

export function GatedNav({ memberName, isAdmin = false }: { memberName: string; isAdmin?: boolean }) {
  const pathname = usePathname()


  const isArchive  = pathname.startsWith('/archive') || pathname.startsWith('/galerie')
  // The forecast is reached from the events, so it counts as part of Upcoming.
  const isUpcoming = pathname.startsWith('/upcoming') || pathname.startsWith('/event') || pathname.startsWith('/weather')
  const isShop     = pathname.startsWith('/shop')

  return (
    <>
      {/* ── Desktop Top Nav ────────────────────────────────────────────────── */}
      <header className="fixed top-0 left-0 right-0 z-30 flex items-center justify-between bg-ink/80 px-6 py-5 backdrop-blur-sm sm:px-12 md:px-20 lg:px-32">
        <Link
          href="/"
          aria-label="SOUS SOL — website"
          className="-my-3.5 whitespace-nowrap py-3.5 font-serif text-[13px] tracking-[0.3em] sm:tracking-[0.4em] text-paper/80 uppercase transition-colors hover:text-paper"
        >
          SOUS SOL
        </Link>

        <div className="flex items-center gap-5 sm:gap-8">
          {/* Desktop links — hidden on mobile, dort übernimmt die Bottom-Nav */}
          <nav className="hidden sm:flex items-center gap-8">
            <Link
              href="/archive"
              className={`-my-3.5 py-3.5 font-sans text-[12px] tracking-[0.12em] sm:tracking-[0.3em] uppercase transition-colors ${
                isArchive ? 'text-paper' : 'text-smoke hover:text-ash'
              }`}
            >
              Archive
            </Link>
            <Link
              href="/upcoming"
              className={`-my-3.5 py-3.5 font-sans text-[12px] tracking-[0.12em] sm:tracking-[0.3em] uppercase transition-colors ${
                isUpcoming ? 'text-paper' : 'text-smoke hover:text-ash'
              }`}
            >
              Upcoming
            </Link>
            <Link
              href="/shop"
              className={`-my-3.5 py-3.5 font-sans text-[12px] tracking-[0.12em] sm:tracking-[0.3em] uppercase transition-colors ${
                isShop ? 'text-paper' : 'text-smoke hover:text-ash'
              }`}
            >
              Shop
            </Link>
            {isAdmin && <Link href="/admin" className="-my-3.5 py-3.5 font-sans text-[12px] tracking-[0.12em] sm:tracking-[0.3em] text-spark uppercase transition-opacity hover:opacity-70">Admin</Link>}
          </nav>

          {/* Wer ist eingeloggt — Name und Abmelden liegen im Dropdown */}
          <MemberMenu name={memberName} isAdmin={isAdmin} />
          {/* Room for the shop's cart button — only on /shop so the avatar sits flush right elsewhere. */}
          {pathname === '/shop' && <span className="h-10 w-10 shrink-0" aria-hidden="true" />}
        </div>
      </header>

      {/* ── Mobile Bottom Nav ──────────────────────────────────────────────── */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center sm:hidden bg-ink/90 backdrop-blur-md border-t border-white/[0.06]">
        <Link
          href="/archive"
          className={`flex flex-1 flex-col items-center gap-1 py-4 transition-colors ${
            isArchive ? 'text-paper' : 'text-white/55'
          }`}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <rect x="1" y="1" width="7" height="7" stroke="currentColor" strokeWidth="1.2"/>
            <rect x="10" y="1" width="7" height="7" stroke="currentColor" strokeWidth="1.2"/>
            <rect x="1" y="10" width="7" height="7" stroke="currentColor" strokeWidth="1.2"/>
            <rect x="10" y="10" width="7" height="7" stroke="currentColor" strokeWidth="1.2"/>
          </svg>
          <span className="font-sans text-[11px] tracking-[0.2em] uppercase">Archive</span>
        </Link>

        <Link
          href="/upcoming"
          className={`flex flex-1 flex-col items-center gap-1 py-4 transition-colors ${
            isUpcoming ? 'text-paper' : 'text-white/55'
          }`}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <rect x="1" y="4" width="16" height="13" rx="1" stroke="currentColor" strokeWidth="1.2"/>
            <line x1="1" y1="8" x2="17" y2="8" stroke="currentColor" strokeWidth="1.2"/>
            <line x1="5" y1="1" x2="5" y2="5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
            <line x1="13" y1="1" x2="13" y2="5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
          </svg>
          <span className="font-sans text-[11px] tracking-[0.2em] uppercase">Upcoming</span>
        </Link>

        <Link
          href="/shop"
          className={`flex flex-1 flex-col items-center gap-1 py-4 transition-colors ${
            isShop ? 'text-paper' : 'text-white/55'
          }`}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path d="M2 6h14l-1.2 10.5H3.2L2 6Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/>
            <path d="M6 6V4.5a3 3 0 0 1 6 0V6" stroke="currentColor" strokeWidth="1.2"/>
          </svg>
          <span className="font-sans text-[11px] tracking-[0.2em] uppercase">Shop</span>
        </Link>

      </nav>
    </>
  )
}
