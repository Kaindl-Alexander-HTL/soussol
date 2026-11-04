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
  if (message.includes('shop:sold_out')) return { status: 409, error: 'Leider nicht mehr genug auf Lager.' }
  if (message.includes('shop:unavailable')) return { status: 409, error: 'Ein Artikel ist nicht mehr verfügbar.' }
  if (message.includes('shop:not_member')) return { status: 403, error: 'Nur für Mitglieder.' }
  if (message.includes('shop:invalid_cart')) return { status: 400, error: 'Warenkorb ungültig.' }
  return { status: 500, error: 'Bestellung konnte nicht reserviert werden.' }
}
