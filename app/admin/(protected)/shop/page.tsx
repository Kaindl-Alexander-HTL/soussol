import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { format } from 'date-fns'
import { getAdminClient } from '@/lib/admin'
import { isSoldOut, orderNumber } from '@/lib/shop'
import { loadShopProducts } from '@/lib/shop-data'
import { NewProductForm, PickupButton } from '@/components/admin/ShopAdmin'

export const metadata: Metadata = { title: 'Shop — SOUS SOL Admin' }

const STATUS_LABELS = { draft: 'Draft', teaser: 'Teaser', live: 'Live', sold_out: 'Sold out' } as const

export default async function ShopAdminPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab === 'orders' ? 'orders' : 'products'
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

  const open = (orders ?? []).filter((o) => o.status === 'paid')
  const done = (orders ?? []).filter((o) => o.status === 'picked_up')
  const tabClass = (active: boolean) =>
    `inline-flex min-h-11 items-center gap-2 border-b-2 font-sans text-[12px] tracking-[0.25em] uppercase transition-colors ${active ? 'border-paper text-paper' : 'border-transparent text-mist hover:text-ash'}`

  return (
    <div className="max-w-5xl">
      <div className="mb-10 flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-serif italic text-3xl text-paper">Shop</h1>
        <Link href="/admin/shop/preview" className="inline-flex min-h-11 items-center font-sans text-[13px] tracking-[0.2em] text-ash uppercase hover:text-paper">Preview shop →</Link>
      </div>

      {/* What we sell vs. what customers bought — two separate tabs. */}
      <nav aria-label="Shop sections" className="mb-10 flex gap-8 border-b border-white/10">
        <Link href="/admin/shop" aria-current={tab === 'products' ? 'page' : undefined} className={tabClass(tab === 'products')}>
          Products <span className="text-smoke">{products.length}</span>
        </Link>
        <Link href="/admin/shop?tab=orders" aria-current={tab === 'orders' ? 'page' : undefined} className={tabClass(tab === 'orders')}>
          Customer orders
          {open.length > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-paper px-1.5 text-[11px] tracking-normal text-ink">{open.length}</span>}
        </Link>
      </nav>

      {tab === 'products' && (
      <section>
        <div className="mb-8 flex flex-col divide-y divide-white/5">
          {products.map((product) => {
            const left = product.variants.some((v) => v.remaining === null)
              ? '∞'
              : product.variants.reduce((sum, v) => sum + (v.is_active ? v.remaining ?? 0 : 0), 0)
            return (
              <Link key={product.id} href={`/admin/shop/${product.id}`} className="flex flex-wrap items-center gap-4 py-3 transition-colors hover:bg-white/[0.02]">
                <span className="flex-1 font-sans text-sm text-ash">{product.name}</span>
                <span className="font-sans text-[13px] text-mist">{(product.price_cents / 100).toFixed(2).replace('.', ',')} € · {product.variants.length} Sizes · {left} left</span>
                <span className="font-sans text-[12px] tracking-[0.2em] text-mist uppercase">{product.status === 'live' && isSoldOut(product.status, product.variants) ? 'Sold out · auto' : STATUS_LABELS[product.status]}</span>
              </Link>
            )
          })}
        </div>
        <h2 className="mt-12 mb-5 font-sans text-[12px] tracking-[0.3em] text-mist uppercase">New product</h2>
        <NewProductForm />
      </section>
      )}

      {tab === 'orders' && [
        { title: `To hand out (${open.length})`, list: open, empty: 'Nothing to hand out.' },
        { title: `Picked up (${done.length})`, list: done, empty: 'Nothing picked up yet.' },
      ].map(({ title, list, empty }) => (
      <section key={title} className="mb-14">
        <h2 className="mb-5 font-sans text-[12px] tracking-[0.3em] text-mist uppercase">{title}</h2>
        {!list.length ? <p className="font-sans text-sm text-mist">{empty}</p> : (
          <div className="flex flex-col divide-y divide-white/5">
            {list.map((order) => (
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
      ))}
    </div>
  )
}

type VariantRef = { label: string; products: { name: string } | { name: string }[] | null }
