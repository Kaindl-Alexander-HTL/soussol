'use client'

import Link from 'next/link'
import { useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/browser'

type Badges = { applications: number; pickups: number }
type Item = { href: string; label: string; badge?: keyof Badges; icon: keyof typeof icons }

// Sidebar groups on desktop (Apple HIG › Sidebars: at most two levels).
const groups: Array<{ title: string; items: Item[] }> = [
  { title: 'Overview', items: [{ href: '/admin', label: 'Dashboard', icon: 'home' }, { href: '/admin/sales', label: 'Sales', icon: 'chart' }] },
  {
    title: 'Content',
    items: [
      { href: '/admin/events', label: 'Events', icon: 'calendar' },
      { href: '/admin/archive', label: 'Archive', icon: 'archive' },
      { href: '/admin/shop', label: 'Shop', badge: 'pickups', icon: 'bag' },
    ],
  },
  { title: 'Community', items: [{ href: '/admin/members', label: 'Members', badge: 'applications', icon: 'people' }] },
  { title: 'Settings', items: [{ href: '/admin/settings', label: 'Fonts & copy', icon: 'type' }] },
]

// Phone tab bar: four destinations plus More (Apple HIG › Tab bars).
const tabs: Item[] = [
  { href: '/admin', label: 'Home', icon: 'home' },
  { href: '/admin/events', label: 'Events', icon: 'calendar' },
  { href: '/admin/members', label: 'Members', badge: 'applications', icon: 'people' },
  { href: '/admin/shop', label: 'Shop', badge: 'pickups', icon: 'bag' },
]
const moreItems: Item[] = [
  { href: '/admin/sales', label: 'Sales', icon: 'chart' },
  { href: '/admin/archive', label: 'Archive', icon: 'archive' },
  { href: '/admin/settings', label: 'Fonts & copy', icon: 'type' },
]

const icons = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  archive: 'M3 4h18v4H3zM5 8v12h14V8M10 12h4',
  bag: 'M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2',
  people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3',
  type: 'M4 7V5h16v2M12 5v14M9 19h6',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
}

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 3 : 1.6} strokeLinecap="round" strokeLinejoin="round">
      <path d={icons[name]} />
    </svg>
  )
}

function Badge({ count }: { count: number }) {
  if (!count) return null
  return <span className="ml-auto min-w-5 rounded-full bg-paper px-1.5 text-center font-sans text-[11px] leading-5 text-ink">{count}</span>
}

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== '/admin' && pathname.startsWith(href))
}

export function AdminNav({ badges }: { badges: Badges }) {
  const pathname = usePathname()
  const router = useRouter()
  // Open only on the page where it was opened, so navigating closes it.
  const [moreOpenOn, setMoreOpenOn] = useState<string | null>(null)
  const moreOpen = moreOpenOn === pathname
  const setMoreOpen = (open: boolean) => setMoreOpenOn(open ? pathname : null)

  async function logout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/admin/login')
    router.refresh()
  }

  const row = (active: boolean) =>
    `flex min-h-10 items-center gap-3 px-3 font-sans text-[15px] transition-colors ${
      active ? 'bg-white/12 text-spark' : 'text-ash hover:bg-white/[0.06] hover:text-spark'
    }`

  return (
    <>
      {/* ── Desktop sidebar ─────────────────────────────────────── */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-white/10 bg-ink lg:flex">
        <Link href="/admin" className="px-6 pt-8 pb-8 font-serif text-[14px] tracking-[0.3em] text-paper uppercase">
          Sous Sol <span className="text-smoke">Admin</span>
        </Link>
        <nav aria-label="Admin" className="flex flex-1 flex-col gap-6 overflow-y-auto px-3">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="mb-1 px-3 font-sans text-[11px] tracking-[0.2em] text-smoke uppercase">{group.title}</p>
              <ul>
                {group.items.map((item) => {
                  const active = isActive(pathname, item.href)
                  return (
                    <li key={item.href}>
                      <Link href={item.href} aria-current={active ? 'page' : undefined} className={row(active)}>
                        <Icon name={item.icon} />
                        {item.label}
                        {item.badge && <Badge count={badges[item.badge]} />}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="border-t border-white/10 px-3 py-4">
          <Link href="/" className={row(false)}>Website ↗</Link>
          <button type="button" onClick={logout} className={`${row(false)} w-full text-left`}>Log out</button>
        </div>
      </aside>

      {/* ── Phone: top bar + bottom tab bar ─────────────────────── */}
      <header className="sticky top-0 z-30 flex h-14 items-center border-b border-white/10 bg-ink/95 px-5 backdrop-blur-md lg:hidden">
        <Link href="/admin" className="-my-3.5 py-3.5 font-serif text-[13px] tracking-[0.3em] text-paper uppercase">
          Sous Sol <span className="text-smoke">Admin</span>
        </Link>
      </header>

      <nav aria-label="Admin" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-white/10 bg-ink/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        {tabs.map((tab) => {
          const active = isActive(pathname, tab.href)
          const count = tab.badge ? badges[tab.badge] : 0
          return (
            <Link key={tab.href} href={tab.href} aria-current={active ? 'page' : undefined} className={`relative flex min-h-14 flex-col items-center justify-center gap-1 font-sans text-[11px] ${active ? 'text-spark' : 'text-smoke'}`}>
              <Icon name={tab.icon} />
              {tab.label}
              {count > 0 && <span className="absolute top-1.5 left-1/2 ml-2 min-w-4 rounded-full bg-paper px-1 text-center text-[10px] leading-4 text-ink">{count}</span>}
            </Link>
          )
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(!moreOpen)}
          aria-expanded={moreOpen}
          className={`flex min-h-14 flex-col items-center justify-center gap-1 font-sans text-[11px] ${moreOpen || moreItems.some((i) => isActive(pathname, i.href)) ? 'text-spark' : 'text-smoke'}`}
        >
          <Icon name="more" />
          More
        </button>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-20 bg-black/60 lg:hidden" onClick={() => setMoreOpen(false)}>
          <div className="absolute inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] border-t border-white/10 bg-ink px-3 py-3" onClick={(e) => e.stopPropagation()}>
            {moreItems.map((item) => (
              <Link key={item.href} href={item.href} className={row(isActive(pathname, item.href))}>
                <Icon name={item.icon} />
                {item.label}
              </Link>
            ))}
            <Link href="/" className={row(false)}>Website ↗</Link>
            <button type="button" onClick={logout} className={`${row(false)} w-full text-left`}>Log out</button>
          </div>
        </div>
      )}
    </>
  )
}
