import { ShopLedger } from '@/components/admin/ShopLedger'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getAdminClient } from '@/lib/admin'
import { formatVienna } from '@/lib/date-time'
import { orderNumber } from '@/lib/shop'
import { loadShopProducts } from '@/lib/shop-data'
import { NewProductForm, PickupButton, ProductList } from '@/components/admin/ShopAdmin'

export const metadata: Metadata = { title: 'Shop — SOUS SOL Admin' }


export default async function ShopAdminPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const requested = (await searchParams).tab
  const tab = requested === 'orders' || requested === 'ledger' ? requested : 'products'
  const supabase = await getAdminClient()
  if (!supabase) redirect('/admin/login')

  const [products, { data: orders }, ledger] = await Promise.all([
    loadShopProducts(),
    supabase
      .from('shop_orders')
      .select('id, buyer_name, stripe_checkout_session_id, total_amount_cents, status, created_at, shop_order_items(quantity, product_variants(label, products(name)))')
      .in('status', ['paid', 'picked_up'])
      .order('created_at', { ascending: false }),
    tab === 'ledger' ? supabase.from('sales_ledger').select('*').order('recorded_at', { ascending: false }).order('line_id').limit(50) : null,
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

      <nav aria-label="Shop sections" className="mb-10 flex flex-wrap gap-x-6 border-b border-white/10">
        <Link href="/admin/shop" aria-current={tab === 'products' ? 'page' : undefined} className={tabClass(tab === 'products')}>
          Products <span className="text-smoke">{products.length}</span>
        </Link>
        <Link href="/admin/shop?tab=orders" aria-current={tab === 'orders' ? 'page' : undefined} className={tabClass(tab === 'orders')}>
          Customer orders
          {open.length > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-paper px-1.5 text-[11px] tracking-normal text-ink">{open.length}</span>}
        </Link>
        <Link href="/admin/shop?tab=ledger" aria-current={tab === 'ledger' ? 'page' : undefined} className={tabClass(tab === 'ledger')}>In person & ledger</Link>
      </nav>

      {ledger && (ledger.error ? <p>Ledger unavailable. Check the shop ledger migration.</p> : <>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-5">
          <p className="max-w-md text-sm text-ash">All shop sales, tickets and manual entries. Changes in Excel stay in your downloaded copy.</p>
          <a className="inline-flex min-h-11 items-center border border-white/40 px-4 text-sm text-paper" href="/api/admin/shop/ledger/export" download>Export Excel · All time ↓</a>
        </div>
        <ShopLedger today={formatVienna(new Date().toISOString(), 'yyyy-MM-dd')} entries={ledger.data}
          pieces={products.filter(p => p.status === 'live').map(p => ({
            name: p.name, price: p.price_cents, sizes: p.variants.filter(v => v.is_active),
          })).filter(p => p.sizes.length)} />
      </>)}

      {tab === 'products' && (
      <section>
        <ProductList products={products} />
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
                <span className="font-sans text-[13px] text-mist">{(order.total_amount_cents / 100).toFixed(2).replace('.', ',')} € · {formatVienna(order.created_at, 'dd.MM.')}</span>
                {order.stripe_checkout_session_id && <PickupButton orderId={order.id} pickedUp={order.status === 'picked_up'} />}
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
