import { after, NextRequest, NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { sendTicketConfirmation, sendTicketSaleNotification } from '@/lib/email'
import { getStripe } from '@/lib/stripe'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { checkoutEventAction } from '@/lib/tickets'

const SESSION_EVENTS = new Set([
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'checkout.session.expired',
])

export async function POST(request: NextRequest) {
  const signature = request.headers.get('stripe-signature')
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!signature || !secret) return NextResponse.json({ error: 'Invalid webhook' }, { status: 400 })

  let event: Stripe.Event
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, secret)
  } catch (error) {
    console.warn('[stripe-webhook] Signatur ungültig:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  if (SESSION_EVENTS.has(event.type)) {
    const session = event.data.object as Stripe.Checkout.Session
    const orderId = session.metadata?.order_id ?? session.client_reference_id
    if (!orderId) return NextResponse.json({ ok: true })

    const action = checkoutEventAction(
      event.type as Parameters<typeof checkoutEventAction>[0],
      session.payment_status,
    )

    if (action === 'fail') {
      const { error } = await supabaseAdmin
        .from('ticket_orders')
        .update({ status: 'failed' })
        .eq('id', orderId)
        .eq('status', 'pending')
      // Throw → 500 → Stripe retries; otherwise the seats stay reserved forever.
      if (error) throw new Error(`Bestellung konnte nicht freigegeben werden: ${error.message}`)
    }

    if (action === 'fulfill') await fulfillOrder(orderId, session)
  }

  if (event.type === 'charge.refunded') {
    const charge = event.data.object as Stripe.Charge
    const paymentIntentId = typeof charge.payment_intent === 'string'
      ? charge.payment_intent
      : charge.payment_intent?.id
    if (paymentIntentId) {
      const { error } = await supabaseAdmin
        .from('ticket_orders')
        .update({ status: 'refunded' })
        .eq('stripe_payment_intent_id', paymentIntentId)
      if (error) throw new Error(`Rückerstattung konnte nicht gespeichert werden: ${error.message}`)
    }
  }

  return NextResponse.json({ ok: true })
}

async function fulfillOrder(orderId: string, session: Stripe.Checkout.Session) {
  const paymentIntentId = typeof session.payment_intent === 'string'
    ? session.payment_intent
    : session.payment_intent?.id ?? null
  const { data: claimed, error } = await supabaseAdmin.rpc('fulfill_ticket_order', {
    p_order_id: orderId,
    p_checkout_session_id: session.id,
    p_payment_intent_id: paymentIntentId,
  })
  if (error) throw new Error(`Bestellung konnte nicht erfüllt werden: ${error.message}`)
  if (!claimed) return

  const { data: order } = await supabaseAdmin
    .from('ticket_orders')
    .select('buyer_name, buyer_email, quantity, total_amount_cents, events(title, starts_at), ticket_types(name)')
    .eq('id', orderId)
    .single()
  if (!order) return

  const eventRow = Array.isArray(order.events) ? order.events[0] : order.events
  const ticketType = Array.isArray(order.ticket_types) ? order.ticket_types[0] : order.ticket_types
  const details = {
    buyerName: order.buyer_name,
    buyerEmail: order.buyer_email,
    eventTitle: eventRow?.title ?? '',
    startsAt: eventRow?.starts_at ?? new Date().toISOString(),
    ticketTypeName: ticketType?.name ?? '',
    quantity: order.quantity,
    totalAmountCents: order.total_amount_cents,
  }

  after(() => sendTicketConfirmation(details).catch((e) => console.error('[stripe-webhook] Kundenmail:', e)))
  after(() => sendTicketSaleNotification({ ...details, overbooked: false }).catch((e) => console.error('[stripe-webhook] Adminmail:', e)))
}
