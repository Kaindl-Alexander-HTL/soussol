import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { OrderDone } from '@/components/OrderDone'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'

export const metadata: Metadata = { title: 'Done — SOUS SOL' }

export default async function ShopThanksPage() {
  if (!hasArchiveAccess(await getCurrentMember())) redirect('/enter?next=%2Fshop')
  return (
    <OrderDone
      clearCart
      message="Your order is paid. The confirmation with your order number is on its way to your inbox. Pick it up at the next SOUS SOL event."
      primary={{ href: '/shop', label: 'Back to the rail' }}
      secondary={{ href: '/upcoming', label: 'Next event →' }}
    />
  )
}
