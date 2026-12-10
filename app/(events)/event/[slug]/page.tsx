import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { getEventAccess } from '@/lib/events'
import { expirePastEvents } from '@/lib/expire-events'
import { getCurrentMember } from '@/lib/member'
import { findRegistrationByEmail } from '@/lib/registration'
import { RegistrationForm } from '@/components/RegistrationForm'
import { TicketPurchaseForm, type TicketTypeWithAvailability } from '@/components/TicketPurchaseForm'
import { getRemainingTicketSpots } from '@/lib/tickets'
import { formatVienna } from '@/lib/date-time'
import { eventWeather } from '@/lib/weather'
import { WeatherIcon } from '@/components/WeatherBackdrop'

const SPORT_LABELS: Record<string, string> = {
  running: 'Running',
  cycling: 'Road cycling',
  volleyball: 'Volleyball',
  other: 'Other',
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const { db, visibilities } = await getEventAccess()
  const { data } = await db
    .from('events')
    .select('title')
    .eq('slug', slug)
    .in('visibility', visibilities)
    .single()
  return { title: data ? `${data.title} — SOUS SOL` : 'SOUS SOL' }
}

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ ticket?: string }>
}) {
  const { slug } = await params
  const { ticket } = await searchParams
  await expirePastEvents()
  // Outer-Circle-Events sind auch über die direkte URL nicht erreichbar:
  // Gäste bekommen 404 statt eines Hinweises, dass es das Event gibt.
  const { db, visibilities } = await getEventAccess()
  const { data: event } = await db
    .from('events')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'upcoming')
    .in('visibility', visibilities)
    .single()

  if (!event) notFound()

  const registrationOpen = event.registration_enabled

  let ticketTypes: TicketTypeWithAvailability[] = []
  if (event.ticketing_enabled) {
    const { data: types } = await supabaseAdmin
      .from('ticket_types')
      .select('id, name, price_cents, capacity_per_ticket, max_tickets')
      .eq('event_id', event.id)
      .eq('is_active', true)
      .order('price_cents')
    const { data: orders } = await supabaseAdmin
      .from('ticket_orders')
      .select('ticket_type_id, quantity, status')
      .eq('event_id', event.id)
      .in('status', ['pending', 'paid'])
    ticketTypes = (types ?? []).map((type) => ({
      ...type,
      remaining: getRemainingTicketSpots(
        type.max_tickets,
        type.capacity_per_ticket,
        (orders ?? []).filter((order) => order.ticket_type_id === type.id),
      ),
    }))
  }

  let spotsLeft: number | null = null
  if (registrationOpen && event.max_participants !== null) {
    const { count } = await supabaseAdmin
      .from('registrations')
      .select('*', { count: 'exact', head: true })
      .eq('event_id', event.id)
      .eq('is_waitlist', false)
    spotsLeft = Math.max(0, event.max_participants - (count ?? 0))
  }

  // Signed-in members get a one-click sign-up instead of the guest form.
  const member = await getCurrentMember()
  let memberRegistration: { is_waitlist: boolean } | undefined
  if (member && registrationOpen && !event.external_signup_url) {
    const { data: registrations } = await supabaseAdmin
      .from('registrations')
      .select('email, is_waitlist')
      .eq('event_id', event.id)
      .not('email', 'is', null)
    memberRegistration = findRegistrationByEmail(registrations ?? [], member.email)
  }

  const weather = await eventWeather(event.starts_at, event.ends_at)
  const eventStartHour = formatVienna(event.starts_at, "yyyy-MM-dd'T'HH:00")
  const eventEndHour = event.ends_at ? formatVienna(event.ends_at, "yyyy-MM-dd'T'HH:00") : eventStartHour
  const dateStr = formatVienna(event.starts_at, 'eeee, d MMMM yyyy')
  const timeStr = formatVienna(event.starts_at, 'HH:mm')
  const endsStr = event.ends_at ? formatVienna(event.ends_at, 'HH:mm') : null

  return (
    <div className="px-6 pb-32 pt-32 sm:pt-40 sm:px-12 md:px-20 lg:px-32">
      <Link
        href="/upcoming"
        className="mb-8 sm:mb-12 inline-flex min-h-11 items-center font-sans text-[12px] tracking-[0.25em] text-smoke uppercase transition-colors hover:text-paper"
      >
        ← Upcoming
      </Link>

      {/* Meta */}
      <div className="mb-5 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-1">
        <span className="font-sans text-[12px] tracking-[0.22em] text-smoke uppercase">
          {SPORT_LABELS[event.sport] ?? event.sport}
        </span>
        <span className="font-sans text-[12px] tracking-[0.15em] text-ash">
          {dateStr} · {timeStr}{endsStr ? `–${endsStr}` : ''}
        </span>
        {event.meeting_point && (
          <span className="font-sans text-[12px] text-smoke">{event.meeting_point}</span>
        )}
        {weather && (
          <Link href="/weather" className="inline-flex min-h-11 items-center gap-1.5 font-sans text-[12px] text-ash transition-colors hover:text-paper sm:min-h-0" title="Forecast for the start time — open the full forecast">
            <WeatherIcon kind={weather.kind} isDay={weather.isDay} className="h-5 w-5 text-paper" />
            {weather.temperature}°C · {weather.label}
            {weather.rainChance !== null && weather.rainChance > 0 ? ` · ${weather.rainChance}% chance` : ''}
            <span aria-hidden="true" className="text-smoke">→</span>
          </Link>
        )}
      </div>

      {/* Title */}
      <h1 className="opsz-display mb-8 sm:mb-10 font-serif italic text-[clamp(1.8rem,6vw,4.5rem)] leading-[1.1] text-paper">
        {event.title}
      </h1>

      {/* Description */}
      {event.description && (
        <div className="mb-16 max-w-2xl">
          {event.description.split('\n\n').map((para: string, i: number) => (
            <p key={i} className="mb-5 font-sans text-sm font-light leading-relaxed text-ash last:mb-0">
              {para}
            </p>
          ))}
        </div>
      )}

      {/* Hourly forecast around the event; the event's own hours are highlighted. */}
      {weather && weather.hours.length > 0 && (
        <section aria-labelledby="event-weather" className="mb-16 max-w-2xl">
          <h2 id="event-weather" className="mb-3 font-sans text-[12px] tracking-[0.3em] text-smoke uppercase">Weather on the day</h2>
          <ol className="flex gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.04] p-2 [scrollbar-width:none]">
            {weather.hours.map((hour) => {
              const during = hour.time >= eventStartHour && hour.time <= eventEndHour
              return (
                <li
                  key={hour.time}
                  className={`flex w-14 shrink-0 flex-col items-center gap-2 rounded-xl py-3 ${during ? 'bg-white/10' : ''}`}
                  aria-current={hour.time === eventStartHour ? 'time' : undefined}
                >
                  <span className={`font-sans text-[12px] ${during ? 'text-paper' : 'text-smoke'}`}>{hour.time.slice(11, 16)}</span>
                  <WeatherIcon kind={hour.kind} isDay={hour.isDay} className="h-6 w-6 text-paper" />
                  <span className="h-3 font-sans text-[11px] text-ash">{hour.rainChance ? `${hour.rainChance}%` : ''}</span>
                  <span className="font-sans text-[15px] text-paper tabular-nums">{hour.temperature}°</span>
                </li>
              )
            })}
          </ol>
          <p className="mt-2 font-sans text-[12px] text-smoke">
            Highlighted: during the event. Forecast by Open-Meteo.{' '}
            <Link href="/weather" className="text-ash underline-offset-4 hover:text-paper hover:underline">Full forecast →</Link>
          </p>
        </section>
      )}

      {ticket === 'success' && (
        <p className="mb-10 border border-white/10 px-4 py-3 font-sans text-sm text-ash">
          Once Stripe confirms your payment, your ticket will arrive by email.
        </p>
      )}
      {ticket === 'cancelled' && (
        <p className="mb-10 font-sans text-sm text-mist">Checkout cancelled — you have not been charged.</p>
      )}

      {/* Capacity hint — nur beim internen RSVP-Flow */}
      {!event.external_signup_url && registrationOpen && spotsLeft !== null && (
        <p className="mb-8 font-sans text-[13px] tracking-[0.15em] text-mist uppercase">
          {spotsLeft === 0 ? 'Sold out — waitlist available' : `${spotsLeft} spots available`}
        </p>
      )}

      {/* Signup-Priorität: externer Partner (Turnier) > internes RSVP > keine Anmeldung */}
      {event.ticketing_enabled ? (
        <TicketPurchaseForm eventId={event.id} ticketTypes={ticketTypes} />
      ) : event.external_signup_url ? (
        <div className="border-t border-white/8 pt-10">
          <a
            href={event.external_signup_url}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-3 font-sans text-[13px] tracking-[0.35em] text-ash uppercase transition-colors duration-500 hover:text-spark"
          >
            <span>Sign up</span>
            <span
              className="inline-block transition-transform duration-500 group-hover:translate-x-1.5"
              aria-hidden="true"
            >
              →
            </span>
          </a>
        </div>
      ) : registrationOpen ? (
        <RegistrationForm
          eventId={event.id}
          member={member ? { name: member.name } : null}
          registered={memberRegistration ? (memberRegistration.is_waitlist ? 'waitlist' : 'success') : null}
        />
      ) : (
        <p className="border-t border-white/8 pt-10 font-sans text-sm text-mist">
          No registration required.
        </p>
      )}
    </div>
  )
}
