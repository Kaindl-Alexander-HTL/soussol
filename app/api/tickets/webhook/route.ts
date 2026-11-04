import { after, NextRequest, NextResponse } from 'next/server'
import type Stripe from 'stripe'
import {
  sendShopOrderConfirmation,
  sendShopSaleNotification,
  sendTicketConfirmation,
  sendTicketSaleNotification,
} from '@/lib/email'
import { orderNumber } from '@/lib/shop'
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

    // One Stripe endpoint for both: shop sessions carry metadata.kind = 'shop'.
    const isShop = session.metadata?.kind === 'shop'

    if (action === 'fail') {
      const { error } = await supabaseAdmin
        .from(isShop ? 'shop_orders' : 'ticket_orders')
        .update({ status: 'failed' })
        .eq('id', orderId)
        .eq('status', 'pending')
      // Throw → 500 → Stripe retries; otherwise the seats stay reserved forever.
      if (error) throw new Error(`Bestellung konnte nicht freigegeben werden: ${error.message}`)
    }

    if (action === 'fulfill') await (isShop ? fulfillShopOrder : fulfillOrder)(orderId, session)
  }

  if (event.type === 'charge.refunded') {
    const charge = event.data.object as Stripe.Charge
    const paymentIntentId = typeof charge.payment_intent === 'string'
      ? charge.payment_intent
      : charge.payment_intent?.id
    if (paymentIntentId) {
      for (const table of ['ticket_orders', 'shop_orders']) {
        const { error } = await supabaseAdmin
          .from(table)
          .update({ status: 'refunded' })
          .eq('stripe_payment_intent_id', paymentIntentId)
        if (error) throw new Error(`Rückerstattung konnte nicht gespeichert werden: ${error.message}`)
      }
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

function paymentIntentIdOf(session: Stripe.Checkout.Session): string | null {
  return typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null
}

async function fulfillShopOrder(orderId: string, session: Stripe.Checkout.Session) {
  const { data: claimed, error } = await supabaseAdmin.rpc('fulfill_shop_order', {
    p_order_id: orderId,
    p_checkout_session_id: session.id,
    p_payment_intent_id: paymentIntentIdOf(session),
  })
  if (error) throw new Error(`Shop-Bestellung konnte nicht erfüllt werden: ${error.message}`)
  if (!claimed) return

  const { data: order } = await supabaseAdmin
    .from('shop_orders')
    .select('buyer_name, buyer_email, total_amount_cents, shop_order_items(quantity, product_variants(label, products(name)))')
    .eq('id', orderId)
    .single()
  if (!order) return

  const details = {
    buyerName: order.buyer_name,
    buyerEmail: order.buyer_email,
    orderNumber: orderNumber(orderId),
    totalAmountCents: order.total_amount_cents,
    items: order.shop_order_items.map((item) => {
      const variant = Array.isArray(item.product_variants) ? item.product_variants[0] : item.product_variants
      const product = Array.isArray(variant?.products) ? variant.products[0] : variant?.products
      return { name: product?.name ?? 'Artikel', label: variant?.label ?? '', quantity: item.quantity }
    }),
  }

  after(() => sendShopOrderConfirmation(details).catch((e) => console.error('[stripe-webhook] Shop-Kundenmail:', e)))
  after(() => sendShopSaleNotification(details).catch((e) => console.error('[stripe-webhook] Shop-Adminmail:', e)))
}
