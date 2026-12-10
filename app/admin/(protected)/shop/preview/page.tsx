import type { Metadata } from 'next'
import Link from 'next/link'
import { ShopView } from '@/components/ShopView'
import { loadShopProducts } from '@/lib/shop-data'

export const metadata: Metadata = { title: 'Shop preview — SOUS SOL Admin' }

// The member shop as it looks, plus drafts; tap a piece to edit it.
export default async function ShopPreviewPage() {
  const products = await loadShopProducts()
  return (
    <div>
      <Link href="/admin/shop" className="inline-flex min-h-11 items-center font-sans text-[13px] tracking-[0.2em] text-smoke uppercase hover:text-paper">← Shop</Link>
      <p className="mt-2 font-sans text-[13px] text-mist">Preview — members don’t see drafts. Tap a piece to edit it.</p>
      <div className="-mt-24 sm:-mt-32">
        <ShopView products={products} notice={null} editBase="/admin/shop" />
      </div>
    </div>
  )
}
