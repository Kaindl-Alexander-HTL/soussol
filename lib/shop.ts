import type { ShopOrderStatus } from './types.ts'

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
