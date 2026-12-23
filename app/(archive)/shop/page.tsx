import type { Metadata } from 'next'
import { z } from 'zod'
import { ShopView } from '@/components/ShopView'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'
import { releaseMemberCheckouts, releaseShopCheckout } from '@/lib/release-checkout'
import { loadShopProducts } from '@/lib/shop-data'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const metadata: Metadata = { title: 'Shop — SOUS SOL' }

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; cancelled_id?: string }>
}) {
  const member = await getCurrentMember()
  const isMember = hasArchiveAccess(member)
  const { order, cancelled_id } = await searchParams

  if (order === 'cancelled') {
    if (isMember) await releaseMemberCheckouts(member!.id)
    else if (cancelled_id && z.guid().safeParse(cancelled_id).success) await releaseShopCheckout(cancelled_id)
  }

  const [products, paidOrders] = await Promise.all([
    loadShopProducts(['teaser', 'live', 'sold_out']),
    isMember
      ? supabaseAdmin
          .from('shop_orders')
          .select('id')
          .eq('member_id', member!.id)
          .eq('status', 'paid')
          .order('created_at', { ascending: false })
          .limit(10)
          .then(({ data }) => data ?? [])
      : Promise.resolve([]),
  ])

  return (
    <ShopView
      // Teasers are unreleased: only the first photo (shown blurred) leaves the server.
      products={products.map((p) =>
        p.status === 'teaser'
          ? { ...p, name: '', description: null, price_cents: 0, variants: [], images: [], model_images: [], modelImageUrls: [], imageUrls: p.imageUrls.slice(0, 1) }
          : p,
      )}
      notice={order === 'cancelled' ? 'cancelled' : null}
      paidOrderIds={paidOrders.map((paid) => paid.id)}
      isGuest={!isMember}
    />
  )
}
