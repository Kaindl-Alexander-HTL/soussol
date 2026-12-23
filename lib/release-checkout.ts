import 'server-only'
import { getStripe } from '@/lib/stripe'
import { supabaseAdmin } from '@/lib/supabase/admin'

// Gives the pieces of an abandoned checkout back right away. Otherwise a buyer who goes back from
// Stripe finds the last piece "sold out" for 30 minutes, reserved by their own first attempt.
// Stripe refuses to expire a session that was already paid, so a paid order is never released.
async function releaseCheckout(table: 'ticket_orders' | 'shop_orders', order: { id: string; stripe_checkout_session_id: string }) {
  try {
    await getStripe().checkout.sessions.expire(order.stripe_checkout_session_id)
  } catch (error) {
    console.warn('[release-checkout] Session not expired:', error instanceof Error ? error.message : error)
    return
  }
  const { error } = await supabaseAdmin.from(table).update({ status: 'failed' }).eq('id', order.id).eq('status', 'pending')
  if (error) console.error('[release-checkout] Order not released:', error.message)
}

export async function releaseMemberCheckouts(memberId: string) {
  const { data } = await supabaseAdmin
    .from('shop_orders')
    .select('id, stripe_checkout_session_id')
    .eq('member_id', memberId)
    .eq('status', 'pending')
    .not('stripe_checkout_session_id', 'is', null)
  await Promise.all((data ?? []).map((order) => releaseCheckout('shop_orders', order)))
}

// Guests have no account; knowing the random order id proves it is their own checkout.
export async function releaseTicketCheckout(orderId: string) {
  const { data } = await supabaseAdmin
    .from('ticket_orders')
    .select('id, stripe_checkout_session_id')
    .eq('id', orderId)
    .eq('status', 'pending')
    .not('stripe_checkout_session_id', 'is', null)
    .maybeSingle()
  if (data) await releaseCheckout('ticket_orders', data)
}

export async function releaseShopCheckout(orderId: string) {
  const { data } = await supabaseAdmin
    .from('shop_orders')
    .select('id, stripe_checkout_session_id')
    .eq('id', orderId)
    .eq('status', 'pending')
    .is('member_id', null)
    .not('stripe_checkout_session_id', 'is', null)
    .maybeSingle()
  if (data) await releaseCheckout('shop_orders', data)
}
