import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getAdminUser } from '@/lib/admin'
import { loadShopProducts } from '@/lib/shop-data'
import { ProductEditor } from '@/components/admin/ShopAdmin'

export const metadata: Metadata = { title: 'Produkt bearbeiten — SOUS SOL Admin' }

export default async function ProductEditPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminUser())) redirect('/admin/login')
  const { id } = await params
  // shortcut: loads the whole catalogue to find one product; fine for a merch shop with a few dozen items.
  const product = (await loadShopProducts()).find((p) => p.id === id)
  if (!product) notFound()

  return (
    <div className="max-w-3xl">
      <div className="mb-10 flex items-center gap-4">
        <Link href="/admin/shop" className="font-sans text-[12px] tracking-[0.2em] text-mist uppercase transition-colors hover:text-ash">← Shop</Link>
        <h1 className="font-serif italic text-3xl text-paper">{product.name}</h1>
      </div>
      <ProductEditor product={product} />
    </div>
  )
}
