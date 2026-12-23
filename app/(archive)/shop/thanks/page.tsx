import type { Metadata } from 'next'
import { OrderDone } from '@/components/OrderDone'

export const metadata: Metadata = { title: 'Done — SOUS SOL' }

export default function ShopThanksPage() {
  return (
    <OrderDone
      clearCart
      message="Your order is paid. The confirmation with your order number is on its way to your inbox. Pick it up at the next SOUS SOL event."
      primary={{ href: '/shop', label: 'Back to the rail' }}
      secondary={{ href: '/upcoming', label: 'Next event →' }}
    />
  )
}
