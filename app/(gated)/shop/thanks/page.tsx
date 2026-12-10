import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { OrderDone } from '@/components/OrderDone'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'

export const metadata: Metadata = { title: 'Done — SOUS SOL' }

export default async function ShopThanksPage() {
  if (!hasArchiveAccess(await getCurrentMember())) redirect('/enter?next=%2Fshop')
  return <OrderDone />
}
