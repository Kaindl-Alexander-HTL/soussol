import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ShopView } from '@/components/ShopView'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'
import { releaseMemberCheckouts } from '@/lib/release-checkout'
import { loadShopProducts } from '@/lib/shop-data'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const metadata: Metadata = { title: 'Shop — SOUS SOL' }

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  // The gated layout already redirects, but pages render in parallel with layouts — check again.
  const member = await getCurrentMember()
  if (!hasArchiveAccess(member)) redirect('/enter?next=%2Fshop')
  const { order } = await searchParams
  if (order === 'cancelled') await releaseMemberCheckouts(member!.id)
  const [products, { data: paidOrders }] = await Promise.all([
    loadShopProducts(['teaser', 'live', 'sold_out']),
    supabaseAdmin.from('shop_orders').select('id').eq('member_id', member!.id).eq('status', 'paid').order('created_at', { ascending: false }).limit(10),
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
      paidOrderIds={(paidOrders ?? []).map((paid) => paid.id)}
    />
  )
}
