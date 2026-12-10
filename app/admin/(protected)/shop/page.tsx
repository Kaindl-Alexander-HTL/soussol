import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { format } from 'date-fns'
import { getAdminClient } from '@/lib/admin'
import { orderNumber } from '@/lib/shop'
import { loadShopProducts } from '@/lib/shop-data'
import { NewProductForm, PickupButton } from '@/components/admin/ShopAdmin'

export const metadata: Metadata = { title: 'Shop — SOUS SOL Admin' }

const STATUS_LABELS = { draft: 'Draft', teaser: 'Teaser', live: 'Live', sold_out: 'Sold out' } as const

export default async function ShopAdminPage() {
  const supabase = await getAdminClient()
  if (!supabase) redirect('/admin/login')

  const [products, { data: orders }] = await Promise.all([
    loadShopProducts(),
    supabase
      .from('shop_orders')
      .select('id, buyer_name, buyer_email, total_amount_cents, status, created_at, shop_order_items(quantity, product_variants(label, products(name)))')
      .in('status', ['paid', 'picked_up'])
      .order('created_at', { ascending: false }),
  ])

  const open = (orders ?? []).filter((o) => o.status === 'paid').length

  return (
    <div className="max-w-5xl">
      <div className="mb-10 flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-serif italic text-3xl text-paper">Shop</h1>
        <Link href="/admin/shop/preview" className="inline-flex min-h-11 items-center font-sans text-[13px] tracking-[0.2em] text-ash uppercase hover:text-paper">Preview shop →</Link>
      </div>

      <section>
        <h2 className="mb-5 font-sans text-[12px] tracking-[0.3em] text-mist uppercase">Products ({products.length})</h2>
        <div className="mb-8 flex flex-col divide-y divide-white/5">
          {products.map((product) => {
            const left = product.variants.some((v) => v.remaining === null)
              ? '∞'
              : product.variants.reduce((sum, v) => sum + (v.is_active ? v.remaining ?? 0 : 0), 0)
            return (
              <Link key={product.id} href={`/admin/shop/${product.id}`} className="flex flex-wrap items-center gap-4 py-3 transition-colors hover:bg-white/[0.02]">
                <span className="flex-1 font-sans text-sm text-ash">{product.name}</span>
                <span className="font-sans text-[13px] text-mist">{(product.price_cents / 100).toFixed(2).replace('.', ',')} € · {product.variants.length} Sizes · {left} left</span>
                <span className="font-sans text-[12px] tracking-[0.2em] text-mist uppercase">{STATUS_LABELS[product.status]}</span>
              </Link>
            )
          })}
        </div>
        <NewProductForm />
      </section>

      <section className="mt-16">
        <h2 className="mb-5 font-sans text-[12px] tracking-[0.3em] text-mist uppercase">Pickup ({open} open)</h2>
        {!orders?.length ? <p className="font-sans text-sm text-mist">No paid orders yet.</p> : (
          <div className="flex flex-col divide-y divide-white/5">
            {orders.map((order) => (
              <div key={order.id} className={`flex flex-wrap items-start gap-4 py-4 ${order.status === 'picked_up' ? 'opacity-40' : ''}`}>
                <span className="w-24 font-mono text-sm text-spark">{orderNumber(order.id)}</span>
                <div className="flex-1">
                  <p className="font-sans text-sm text-ash">{order.buyer_name}</p>
                  <ul className="mt-1 font-sans text-[13px] text-mist">
                    {order.shop_order_items.map((item: { quantity: number; product_variants: VariantRef | VariantRef[] | null }, i: number) => {
                      const variant = Array.isArray(item.product_variants) ? item.product_variants[0] : item.product_variants
                      const product = Array.isArray(variant?.products) ? variant.products[0] : variant?.products
                      return <li key={i}>{item.quantity} × {product?.name} ({variant?.label})</li>
                    })}
                  </ul>
                </div>
                <span className="font-sans text-[13px] text-mist">{(order.total_amount_cents / 100).toFixed(2).replace('.', ',')} € · {format(new Date(order.created_at), 'dd.MM.')}</span>
                <PickupButton orderId={order.id} pickedUp={order.status === 'picked_up'} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

type VariantRef = { label: string; products: { name: string } | { name: string }[] | null }
