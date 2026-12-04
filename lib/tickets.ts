export type TicketOrderStatus = 'pending' | 'paid' | 'failed' | 'refunded'

type CheckoutEventType =
  | 'checkout.session.completed'
  | 'checkout.session.async_payment_succeeded'
  | 'checkout.session.async_payment_failed'
  | 'checkout.session.expired'

export function checkoutEventAction(
  eventType: CheckoutEventType,
  paymentStatus: string | null,
): 'fulfill' | 'fail' | 'ignore' {
  if (eventType === 'checkout.session.async_payment_failed' || eventType === 'checkout.session.expired') {
    return 'fail'
  }

  if (
    (eventType === 'checkout.session.completed' ||
      eventType === 'checkout.session.async_payment_succeeded') &&
    paymentStatus !== 'unpaid'
  ) {
    return 'fulfill'
  }

  return 'ignore'
}

export function getRemainingTicketSpots(
  maxSpots: number | null,
  capacityPerTicket: number,
  orders: Array<{ quantity: number; status: TicketOrderStatus }>,
): number | null {
  if (maxSpots === null) return null

  const reservedSpots = orders
    .filter((order) => order.status === 'pending' || order.status === 'paid')
    .reduce((sum, order) => sum + order.quantity * capacityPerTicket, 0)

  return Math.max(0, maxSpots - reservedSpots)
}

export function isCheckoutUrlAllowed(value: string | null): value is string {
  if (!value) return false

  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === 'checkout.stripe.com'
  } catch {
    return false
  }
}
