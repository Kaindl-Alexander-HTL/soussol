import { randomBytes, randomUUID } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { checkRateLimits, rateLimited, rateLimitUnavailable } from '@/lib/rate-limit'
import { releaseTicketCheckout } from '@/lib/release-checkout'
import { RequestBodyError, readJsonBody } from '@/lib/request-body'
import { getStripe } from '@/lib/stripe'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { isCheckoutUrlAllowed } from '@/lib/tickets'

const schema = z.object({
  event_id: z.guid(),
  ticket_type_id: z.guid(),
  quantity: z.number().int().min(1).max(20),
  buyer_name: z.string().trim().min(1).max(200),
  buyer_email: z.string().trim().toLowerCase().email().max(200),
  // Order of this buyer's previous attempt; its seats are given back first.
  replaces: z.guid().optional(),
})

export async function POST(request: NextRequest) {
  try {
    const limit = await checkRateLimits(request, [
      { bucket: 'ticket-checkout:ip', maxRequests: 12, windowSeconds: 10 * 60 },
    ])
    if (!limit.allowed) return rateLimited(limit.retryAfter)
  } catch (error) {
    console.error('[ticket-checkout] Rate-Limit fehlgeschlagen:', error)
    return rateLimitUnavailable()
  }

  let body: unknown
  try {
    body = await readJsonBody(request, 8 * 1024)
  } catch (error) {
    const status = error instanceof RequestBodyError ? error.status : 400
    return NextResponse.json({ error: 'Invalid request.' }, { status })
  }

  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { event_id, ticket_type_id, quantity, buyer_name, buyer_email, replaces } = parsed.data
  const [{ data: event }, { data: ticketType }] = await Promise.all([
    supabaseAdmin
      .from('events')
      .select('id, slug, title, ticketing_enabled, status')
      .eq('id', event_id)
      .single(),
    supabaseAdmin
      .from('ticket_types')
      .select('id, event_id, name, price_cents, capacity_per_ticket, max_tickets, is_active')
      .eq('id', ticket_type_id)
      .single(),
  ])

  if (!event) return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
  if (!event.ticketing_enabled || event.status !== 'upcoming') {
    return NextResponse.json({ error: 'Ticket sales are unavailable.' }, { status: 409 })
  }
  if (!ticketType || ticketType.event_id !== event_id || !ticketType.is_active) {
    return NextResponse.json({ error: 'Ticket type unavailable.' }, { status: 404 })
  }

  if (replaces) await releaseTicketCheckout(replaces)

  const orderId = randomUUID()
  const totalAmountCents = ticketType.price_cents * quantity
  const { data: reserved, error: reserveError } = await supabaseAdmin.rpc('reserve_ticket_order', {
    p_order_id: orderId,
    p_event_id: event_id,
    p_ticket_type_id: ticket_type_id,
    p_buyer_name: buyer_name,
    p_buyer_email: buyer_email,
    p_quantity: quantity,
    p_total_amount_cents: totalAmountCents,
  })

  if (reserveError) {
    console.error('[ticket-checkout] Reservierung fehlgeschlagen:', reserveError.message)
    return NextResponse.json({ error: 'Could not reserve your ticket.' }, { status: 500 })
  }
  if (!reserved) {
    return NextResponse.json({ error: 'Not enough spots available.' }, { status: 409 })
  }

  try {
    const integrationIdentifier = `soussol_checkout_${randomBytes(4).toString('hex')}`
    const session = await getStripe().checkout.sessions.create(
      {
        mode: 'payment',
        customer_email: buyer_email,
        client_reference_id: orderId,
        line_items: [{
          price_data: {
            currency: 'eur',
            unit_amount: ticketType.price_cents,
            product_data: { name: `${event.title} — ${ticketType.name}` },
          },
          quantity,
        }],
        metadata: { order_id: orderId, event_id, ticket_type_id },
        success_url: `${request.nextUrl.origin}/event/${event.slug}/done`,
        cancel_url: `${request.nextUrl.origin}/event/${event.slug}?ticket=cancelled&order=${orderId}`,
        expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
        integration_identifier: integrationIdentifier,
      },
      { idempotencyKey: orderId },
    )

    if (!isCheckoutUrlAllowed(session.url)) throw new Error('Stripe lieferte keine sichere Checkout-URL')

    const { error: updateError } = await supabaseAdmin
      .from('ticket_orders')
      .update({ stripe_checkout_session_id: session.id })
      .eq('id', orderId)
    if (updateError) throw updateError

    return NextResponse.json({ url: session.url, order_id: orderId })
  } catch (error) {
    await supabaseAdmin.from('ticket_orders').update({ status: 'failed' }).eq('id', orderId)
    console.error('[ticket-checkout] Stripe-Session fehlgeschlagen:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Could not start checkout.' }, { status: 502 })
  }
}
