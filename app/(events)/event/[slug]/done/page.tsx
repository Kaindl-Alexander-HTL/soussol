import type { Metadata } from 'next'
import { OrderDone } from '@/components/OrderDone'

export const metadata: Metadata = { title: 'Done — SOUS SOL' }

export default async function TicketDonePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return (
    <OrderDone
      message="Your ticket is paid. It is on its way to your inbox — show it at the door."
      primary={{ href: `/event/${encodeURIComponent(slug)}`, label: 'Back to the event' }}
      secondary={{ href: '/upcoming', label: 'All events →' }}
    />
  )
}
