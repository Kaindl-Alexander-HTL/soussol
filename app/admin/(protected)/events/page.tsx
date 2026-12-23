import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getAdminClient } from '@/lib/admin'
import { formatVienna } from '@/lib/date-time'
import { DeleteEventButton } from '@/components/admin/DeleteEventButton'
import { EventStatusActions } from '@/components/admin/EventStatusActions'
import { EditEventButton } from '@/components/admin/EventForm'
import { expirePastEvents } from '@/lib/expire-events'

export const metadata: Metadata = { title: 'Events — SOUS SOL Admin' }

type Tab = 'upcoming' | 'past' | 'cancelled'

const TABS: { value: Tab; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
  { value: 'cancelled', label: 'Cancelled' },
]

const SPORT_LABELS: Record<string, string> = {
  running: 'Running',
  cycling: 'Road cycling',
  volleyball: 'Volleyball',
  other: 'Other',
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const { tab } = await searchParams
  const activeTab: Tab = (tab === 'past' || tab === 'cancelled') ? tab : 'upcoming'

  const supabase = await getAdminClient()
  if (!supabase) redirect('/admin/login')
  await expirePastEvents()

  const [{ data: events }, { data: regCounts }] = await Promise.all([
    supabase
      .from('events')
      .select('*')
      .eq('status', activeTab)
      .order('starts_at', { ascending: activeTab === 'upcoming' }),
    supabase
      .from('registrations')
      .select('event_id'),
  ])

  const countMap = (regCounts ?? []).reduce<Record<string, number>>((acc, r) => {
    acc[r.event_id] = (acc[r.event_id] ?? 0) + 1
    return acc
  }, {})

  return (
    <div className="max-w-5xl">
      <div className="mb-12 flex items-center justify-between">
        <h1 className="font-serif italic text-4xl text-paper">Events</h1>
        <Link
          href="/admin/events/new"
          className="btn-primary"
        >
          + New
        </Link>
      </div>

      {/* Tabs */}
      <div className="mb-8 flex gap-6 border-b border-white/8 pb-px">
        {TABS.map(({ value, label }) => (
          <Link
            key={value}
            href={`/admin/events?tab=${value}`}
            className={`-mt-3.5 pt-3.5 pb-3 font-sans text-[12px] tracking-[0.25em] uppercase transition-colors ${
              activeTab === value
                ? 'border-b border-spark text-spark'
                : 'text-mist hover:text-ash'
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {/* List */}
      {!events?.length ? (
        <p className="font-sans text-sm text-mist">No events.</p>
      ) : (
        <div className="flex flex-col divide-y divide-white/5">
          {events.map((event) => (
            <div key={event.id} className="group flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
              <Link
                href={`/admin/events/${event.id}`}
                className="flex min-h-11 basis-full flex-wrap items-center gap-x-6 gap-y-1 transition-colors lg:flex-1 lg:basis-0 lg:flex-nowrap"
              >
                <span className="w-28 shrink-0 font-sans text-[13px] text-mist">
                  {formatVienna(event.starts_at, 'd MMM yyyy')}
                </span>
                <span className="basis-full font-sans text-sm font-light text-ash lg:flex-1 lg:basis-0 group-hover:text-spark transition-colors">
                  {event.title}
                </span>
                <span className="font-sans text-[12px] tracking-[0.15em] text-white/55 uppercase">
                  {SPORT_LABELS[event.sport] ?? event.sport}
                </span>
                {event.registration_enabled && (
                  <span className="font-sans text-[13px] text-mist">
                    {countMap[event.id] ?? 0} reg.
                  </span>
                )}
              </Link>
              <EditEventButton
                event={{
                  id: event.id,
                  title: event.title,
                  sport: event.sport,
                  starts_at: event.starts_at,
                  ends_at: event.ends_at ?? '',
                  meeting_point: event.meeting_point ?? '',
                  description: event.description ?? '',
                  max_participants: event.max_participants?.toString() ?? '',
                  registration_enabled: event.registration_enabled,
                  external_signup_url: event.external_signup_url ?? '',
                  ticketing_enabled: event.ticketing_enabled ?? false,
                  status: event.status,
                  visibility: event.visibility ?? 'public',
                }}
              />
              <EventStatusActions id={event.id} status={activeTab} />
              <DeleteEventButton id={event.id} title={event.title} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
