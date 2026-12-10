import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ShopView } from '@/components/ShopView'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'
import { loadShopProducts } from '@/lib/shop-data'

export const metadata: Metadata = { title: 'Shop — SOUS SOL' }

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  // The gated layout already redirects, but pages render in parallel with layouts — check again.
  if (!hasArchiveAccess(await getCurrentMember())) redirect('/enter?next=%2Fshop')
  const { order } = await searchParams
  const products = await loadShopProducts(['teaser', 'live', 'sold_out'])

  return (
    <ShopView
      // Teasers are unreleased: only the first photo (shown blurred) leaves the server.
      products={products.map((p) =>
        p.status === 'teaser'
          ? { ...p, name: '', description: null, price_cents: 0, variants: [], images: [], model_images: [], modelImageUrls: [], imageUrls: p.imageUrls.slice(0, 1) }
          : p,
      )}
      notice={order === 'success' ? 'success' : order === 'cancelled' ? 'cancelled' : null}
    />
  )
}
