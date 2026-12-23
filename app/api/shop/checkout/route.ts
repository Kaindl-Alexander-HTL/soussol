import { randomUUID } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'
import { checkRateLimits, rateLimited, rateLimitUnavailable } from '@/lib/rate-limit'
import { releaseMemberCheckouts } from '@/lib/release-checkout'
import { RequestBodyError, readJsonBody } from '@/lib/request-body'
import { reserveErrorResponse } from '@/lib/shop'
import { getStripe } from '@/lib/stripe'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { isCheckoutUrlAllowed } from '@/lib/tickets'

// Only variant ids and quantities come from the browser; prices and names are read from the DB.
const schema = z.object({
  items: z.array(z.object({
    variant_id: z.guid(),
    quantity: z.number().int().min(1).max(10),
  })).min(1).max(20),
})

export async function POST(request: NextRequest) {
  const member = await getCurrentMember()
  if (!hasArchiveAccess(member)) return NextResponse.json({ error: 'Members only.' }, { status: 403 })

  try {
    const limit = await checkRateLimits(request, [
      { bucket: 'shop-checkout:member', identity: member!.id, maxRequests: 12, windowSeconds: 10 * 60 },
    ])
    if (!limit.allowed) return rateLimited(limit.retryAfter)
  } catch (error) {
    console.error('[shop-checkout] Rate-Limit fehlgeschlagen:', error)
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
  if (!parsed.success) return NextResponse.json({ error: 'Invalid cart.' }, { status: 400 })

  // One open checkout per member: a second tap or a retry replaces the first, it never adds a second payable one.
  await releaseMemberCheckouts(member!.id)

  const orderId = randomUUID()
  const { error: reserveError } = await supabaseAdmin.rpc('reserve_shop_order', {
    p_order_id: orderId,
    p_member_id: member!.id,
    p_items: parsed.data.items,
  })
  if (reserveError) {
    const { status, error } = reserveErrorResponse(reserveError.message)
    if (status === 500) console.error('[shop-checkout] Reservierung fehlgeschlagen:', reserveError.message)
    return NextResponse.json({ error }, { status })
  }

  try {
    const { data: items, error: itemsError } = await supabaseAdmin
      .from('shop_order_items')
      .select('quantity, unit_price_cents, product_variants(label, products(name))')
      .eq('order_id', orderId)
    if (itemsError || !items?.length) throw new Error(itemsError?.message ?? 'No items')

    const session = await getStripe().checkout.sessions.create(
      {
        mode: 'payment',
        customer_email: member!.email,
        client_reference_id: orderId,
        line_items: items.map((item) => {
          const variant = Array.isArray(item.product_variants) ? item.product_variants[0] : item.product_variants
          const product = Array.isArray(variant?.products) ? variant.products[0] : variant?.products
          return {
            price_data: {
              currency: 'eur',
              unit_amount: item.unit_price_cents,
              product_data: { name: `${product?.name ?? 'Item'} — ${variant?.label ?? ''}` },
            },
            quantity: item.quantity,
          }
        }),
        metadata: { kind: 'shop', order_id: orderId },
        success_url: `${request.nextUrl.origin}/shop/thanks`,
        cancel_url: `${request.nextUrl.origin}/shop?order=cancelled`,
        expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      },
      { idempotencyKey: orderId },
    )

    if (!isCheckoutUrlAllowed(session.url)) throw new Error('Stripe lieferte keine sichere Checkout-URL')

    const { error: updateError } = await supabaseAdmin
      .from('shop_orders')
      .update({ stripe_checkout_session_id: session.id })
      .eq('id', orderId)
    if (updateError) throw updateError

    return NextResponse.json({ url: session.url, order_id: orderId })
  } catch (error) {
    await supabaseAdmin.from('shop_orders').update({ status: 'failed' }).eq('id', orderId)
    console.error('[shop-checkout] Stripe-Session fehlgeschlagen:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Could not start checkout.' }, { status: 502 })
  }
}
