import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { createClient as createPlainClient, type SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { expirePastEvents } from '@/lib/expire-events'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'
import { getRemainingTicketSpots } from '@/lib/tickets'

export type EventVisibility = 'public' | 'outer'

// Wer welche Events sehen darf.
//
// Gäste: anon-Client, nur 'public'. Die RLS-Policy blockt outer-Events
// zusätzlich auf DB-Ebene, damit der öffentliche anon key nichts durchlässt.
//
// Mitglieder (outer/inner): deren Zugang hängt am signierten sous_pass-Cookie,
// nicht an Supabase Auth — RLS kann das nicht prüfen. Deshalb liest der Server
// hier bewusst per Service-Role, nachdem das Cookie verifiziert wurde, und
// schränkt die Sichtbarkeit selbst per .in('visibility', …) ein.
export async function getEventAccess(): Promise<{
  isMember: boolean
  db: SupabaseClient
  visibilities: EventVisibility[]
}> {
  const member = await getCurrentMember()

  if (hasArchiveAccess(member)) {
    return { isMember: true, db: supabaseAdmin, visibilities: ['public', 'outer'] }
  }

  return { isMember: false, db: await createClient(), visibilities: ['public'] }
}

// Guests all see the same pages, so a rush on a shared link hits the database a few times a minute
// instead of once per visitor. Members read live. Admin changes clear the cache (tag "events"), and
// sign-up and checkout always check the real numbers again.
const guestDb = () =>
  createPlainClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } })

async function loadUpcoming(db: SupabaseClient, visibilities: EventVisibility[]) {
  await expirePastEvents()
  const { data, error } = await db
    .from('events')
    .select('id, slug, title, sport, starts_at, ends_at, meeting_point, description, registration_enabled, visibility')
    .eq('status', 'upcoming')
    .in('visibility', visibilities)
    .order('starts_at', { ascending: true })
  if (error) throw new Error(`Could not load events: ${error.message}`)
  return data
}

// The time slot is part of the cache key: `revalidate` alone would still hand the first guest after a
// quiet night the list from yesterday evening.
const CACHE_SECONDS = 20

function forGuests<T>(key: string, load: () => Promise<T>): Promise<T> {
  const slot = Math.floor(Date.now() / (CACHE_SECONDS * 1000))
  return unstable_cache(load, [key, String(slot)], { tags: ['events'], revalidate: CACHE_SECONDS })()
}

export async function getUpcomingEvents() {
  const { isMember, db, visibilities } = await getEventAccess()
  return isMember ? loadUpcoming(db, visibilities) : forGuests('guest-upcoming', () => loadUpcoming(guestDb(), ['public']))
}

// Outer-Circle-Events sind auch über die direkte URL nicht erreichbar:
// Gäste bekommen 404 statt eines Hinweises, dass es das Event gibt.
async function loadEvent(slug: string, db: SupabaseClient, visibilities: EventVisibility[]) {
  await expirePastEvents()
  const { data: event, error } = await db
    .from('events')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'upcoming')
    .in('visibility', visibilities)
    .maybeSingle()
  if (error) throw new Error(`Could not load event: ${error.message}`)
  if (!event) return null

  const [{ data: types }, { data: orders }, { count }] = await Promise.all([
    supabaseAdmin
      .from('ticket_types')
      .select('id, name, price_cents, capacity_per_ticket, max_tickets')
      .eq('event_id', event.id)
      .eq('is_active', true)
      .order('price_cents'),
    supabaseAdmin
      .from('ticket_orders')
      .select('ticket_type_id, quantity, status')
      .eq('event_id', event.id)
      .in('status', ['pending', 'paid']),
    supabaseAdmin
      .from('registrations')
      .select('*', { count: 'exact', head: true })
      .eq('event_id', event.id)
      .eq('is_waitlist', false),
  ])

  return {
    event,
    ticketTypes: event.ticketing_enabled
      ? (types ?? []).map((type) => ({
          ...type,
          remaining: getRemainingTicketSpots(
            type.max_tickets,
            type.capacity_per_ticket,
            (orders ?? []).filter((order) => order.ticket_type_id === type.id),
          ),
        }))
      : [],
    spotsLeft:
      event.registration_enabled && event.max_participants !== null
        ? Math.max(0, event.max_participants - (count ?? 0))
        : null,
  }
}

export const getEventPage = cache(async (slug: string, live = false) => {
  const { isMember, db, visibilities } = await getEventAccess()
  return isMember || live ? loadEvent(slug, db, visibilities) : forGuests(`guest-event:${slug}`, () => loadEvent(slug, guestDb(), ['public']))
})
