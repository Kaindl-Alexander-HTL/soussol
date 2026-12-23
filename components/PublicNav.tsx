'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { MemberMenu } from '@/components/MemberMenu'

export function PublicNav({
  isMember = false,
  memberName = '',
  isAdmin = false,
}: {
  isMember?: boolean
  memberName?: string
  isAdmin?: boolean
}) {
  const pathname = usePathname()


  const isEvents = pathname.startsWith('/upcoming') || pathname.startsWith('/event')
  const isShop = pathname.startsWith('/shop')
  const isArchive = pathname.startsWith('/archive') || pathname.startsWith('/galerie')

  return (
    <header className="fixed top-0 left-0 right-0 z-30 flex items-center justify-between bg-ink/80 px-6 py-5 backdrop-blur-sm sm:px-12 md:px-20 lg:px-32">
      <Link
        href="/"
        className="-my-3.5 whitespace-nowrap py-3.5 font-serif text-[13px] tracking-[0.3em] sm:tracking-[0.4em] text-paper/80 uppercase transition-colors hover:text-paper"
      >
        SOUS SOL
      </Link>

      <nav className="flex items-center gap-3 sm:gap-8">
        <Link
          href="/upcoming"
          className={`-my-3.5 py-3.5 font-sans text-[12px] tracking-[0.12em] sm:tracking-[0.3em] uppercase transition-colors ${
            isEvents ? 'text-paper' : 'text-smoke hover:text-ash'
          }`}
        >
          Events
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
        {!isMember && (
          <Link
            href="/archive"
            className={`-my-3.5 py-3.5 font-sans text-[12px] tracking-[0.12em] sm:tracking-[0.3em] uppercase transition-colors ${
              isArchive ? 'text-paper' : 'text-smoke hover:text-ash'
            }`}
          >
            Archive
          </Link>
        )}
        {!isMember && <Link href="/enter?next=%2Farchive" className="-my-3.5 py-3.5 font-sans text-[12px] tracking-[0.12em] sm:tracking-[0.3em] text-smoke uppercase transition-colors hover:text-ash">Enter</Link>}

        {/* Mitglieder kommen von den öffentlichen Seiten zurück ins Archiv und
            sehen, als wer sie unterwegs sind. Gäste sehen den Weg hinein. */}
        {isMember ? (
          <>
            <Link
              href="/archive"
              className="-my-3.5 py-3.5 font-sans text-[12px] tracking-[0.12em] sm:tracking-[0.3em] text-spark uppercase transition-opacity hover:opacity-70"
            >
              Archive
            </Link>
            <MemberMenu name={memberName} isAdmin={isAdmin} />
          </>
        ) : null}
        {pathname === '/shop' && <span className="h-10 w-10 shrink-0" aria-hidden="true" />}
      </nav>
    </header>
  )
}
