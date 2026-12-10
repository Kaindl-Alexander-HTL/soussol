import type { ProductStatus, ShopOrderStatus } from './types.ts'

const RESERVING: ShopOrderStatus[] = ['pending', 'paid', 'picked_up']

// null stock = unlimited. Failed/refunded orders give their pieces back.
export function remainingStock(
  stock: number | null,
  items: Array<{ quantity: number; status: ShopOrderStatus }>,
): number | null {
  if (stock === null) return null
  const reserved = items
    .filter((item) => RESERVING.includes(item.status))
    .reduce((sum, item) => sum + item.quantity, 0)
  return Math.max(0, stock - reserved)
}

// Short code the member shows at the door.
export function orderNumber(orderId: string): string {
  return orderId.replaceAll('-', '').slice(0, 8).toUpperCase()
}

// Maps the 'shop:<reason>' exceptions raised by reserve_shop_order to an HTTP answer.
export function reserveErrorResponse(message: string): { status: number; error: string } {
  if (message.includes('shop:sold_out')) return { status: 409, error: 'Sorry, not enough left in stock.' }
  if (message.includes('shop:unavailable')) return { status: 409, error: 'An item is no longer available.' }
  if (message.includes('shop:not_member')) return { status: 403, error: 'Members only.' }
  if (message.includes('shop:invalid_cart')) return { status: 400, error: 'Invalid cart.' }
  return { status: 500, error: 'Could not reserve your order.' }
}

// Nothing left to buy (every size switched off or used up) counts as sold out on its own —
// nobody has to flip the status. Adding stock brings the piece back automatically.
export function isSoldOut(
  status: ProductStatus,
  variants: Array<{ is_active: boolean; remaining: number | null }>,
): boolean {
  return status === 'sold_out' || variants.every((v) => !v.is_active || v.remaining === 0)
}

// Same window as the Stripe checkout session (expires_at in the checkout route).
const CHECKOUT_WINDOW_MS = 30 * 60 * 1000

// Can a product be deleted, given the orders that contain it? Real sales keep it (the order must
// still say what was bought); a checkout still open could get paid any minute. Abandoned or failed
// checkouts don't count — they are removed together with the product.
export function deleteBlocker(
  orders: Array<{ status: ShopOrderStatus; created_at: string }>,
  now = new Date(),
): 'sold' | 'checkout' | null {
  if (orders.some((o) => o.status === 'paid' || o.status === 'picked_up' || o.status === 'refunded')) return 'sold'
  if (orders.some((o) => o.status === 'pending' && now.getTime() - new Date(o.created_at).getTime() < CHECKOUT_WINDOW_MS)) return 'checkout'
  return null
}
