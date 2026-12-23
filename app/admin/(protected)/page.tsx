import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getAdminClient } from '@/lib/admin'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { formatVienna } from '@/lib/date-time'

export const metadata: Metadata = {
  title: 'Admin — SOUS SOL',
  robots: { index: false, follow: false },
}

const label = 'font-sans text-[12px] tracking-[0.15em] text-smoke uppercase'

export default async function AdminDashboard() {
  const supabase = await getAdminClient()
  if (!supabase) redirect('/admin/login')

  const [
    { count: eventCount },
    { count: mementoCount },
    { count: registrationCount },
    { count: memberCount },
    { count: applicationCount },
    { count: pickupCount },
    { data: nextEvents },
    { data: registrations },
  ] = await Promise.all([
    supabase.from('events').select('*', { count: 'exact', head: true }).eq('status', 'upcoming'),
    supabase.from('mementos').select('*', { count: 'exact', head: true }),
    supabase.from('registrations').select('*', { count: 'exact', head: true }),
    supabaseAdmin.from('members').select('*', { count: 'exact', head: true }).eq('is_active', true),
    supabaseAdmin.from('applications').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    supabaseAdmin.from('shop_orders').select('*', { count: 'exact', head: true }).eq('status', 'paid'),
    supabase.from('events').select('id, title, starts_at, registration_enabled').eq('status', 'upcoming').order('starts_at').limit(5),
    supabase.from('registrations').select('event_id'),
  ])

  const regsByEvent = (registrations ?? []).reduce<Record<string, number>>((acc, r) => {
    acc[r.event_id] = (acc[r.event_id] ?? 0) + 1
    return acc
  }, {})

  // Things that wait on Tim come first and stand out; the rest is reference.
  const todo = [
    { label: 'Open applications', value: applicationCount ?? 0, href: '/admin/members', action: 'Review' },
    { label: 'Shop pickups', value: pickupCount ?? 0, href: '/admin/shop', action: 'Hand out' },
  ]
  const stats = [
    { label: 'Members', value: memberCount ?? 0, href: '/admin/members' },
    { label: 'Upcoming events', value: eventCount ?? 0, href: '/admin/events' },
    { label: 'Registrations', value: registrationCount ?? 0, href: '/admin/events' },
    { label: 'Mementos', value: mementoCount ?? 0, href: '/admin/archive' },
  ]

  return (
    <div className="mx-auto w-full max-w-7xl">
      <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className={`${label} mb-3`}>{formatVienna(new Date().toISOString(), 'EEEE, d MMMM')}</p>
          <h1 className="font-serif italic text-4xl text-paper sm:text-5xl">Dashboard</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/events/new" className="btn-primary">+ Event</Link>
          <Link href="/admin/archive/new" className="btn-secondary">+ Memento</Link>
          <Link href="/admin/shop" className="btn-secondary">+ Product</Link>
        </div>
      </div>

      <section aria-label="To do" className="mb-6 grid gap-4 sm:grid-cols-2">
        {todo.map(({ label: name, value, href, action }) => (
          <Link
            key={name}
            href={href}
            className={`group flex items-center justify-between gap-6 p-6 transition-colors sm:p-8 ${
              value > 0 ? 'bg-paper text-ink hover:bg-paper/90' : 'border border-white/15 text-spark hover:border-white/40'
            }`}
          >
            <div>
              <p className="mb-3 font-sans text-5xl font-light leading-none">{value}</p>
              <p className={`font-sans text-[13px] tracking-[0.2em] uppercase ${value > 0 ? 'text-ink/70' : 'text-smoke'}`}>{name}</p>
            </div>
            <span className={`whitespace-nowrap font-sans text-[13px] tracking-[0.2em] uppercase ${value > 0 ? 'text-ink' : 'text-smoke group-hover:text-spark'}`}>
              {value > 0 ? `${action} →` : 'All done ✓'}
            </span>
          </Link>
        ))}
      </section>

      <section aria-label="Overview" className="mb-14 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(({ label: name, value, href }) => (
          <Link key={name} href={href} className="group border border-white/15 p-6 transition-colors hover:border-white/40 sm:p-8">
            <p className="mb-3 font-sans text-4xl font-light leading-none text-spark">{value}</p>
            <p className={`${label} transition-colors group-hover:text-spark`}>{name}</p>
          </Link>
        ))}
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className={label}>Next events</h2>
          <Link href="/admin/events" className={`${label} inline-flex min-h-11 items-center hover:text-spark`}>All events →</Link>
        </div>
        {!nextEvents?.length ? (
          <p className="border border-white/15 p-8 font-sans text-sm text-smoke">
            No upcoming events. <Link href="/admin/events/new" className="text-spark underline underline-offset-4">Create one</Link>.
          </p>
        ) : (
          <ul className="divide-y divide-white/10 border-y border-white/10">
            {nextEvents.map((event) => (
              <li key={event.id}>
                <Link href={`/admin/events/${event.id}`} className="group flex min-h-14 items-center gap-6 py-4 transition-colors hover:bg-white/[0.03]">
                  <span className="w-28 shrink-0 font-sans text-[13px] text-smoke sm:w-40">{formatVienna(event.starts_at, 'EEE d MMM, HH:mm')}</span>
                  <span className="flex-1 font-sans text-base text-ash group-hover:text-spark">{event.title}</span>
                  {event.registration_enabled && (
                    <span className="font-sans text-[13px] text-smoke">{regsByEvent[event.id] ?? 0} registered</span>
                  )}
                  <span aria-hidden className="text-smoke group-hover:text-spark">→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
