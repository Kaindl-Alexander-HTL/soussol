import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getAdminClient } from '@/lib/admin'
import { RANGES, buckets, change, parseRange, periods, summarize, within, type Sale } from '@/lib/sales'
import { SalesChart } from '@/components/admin/SalesChart'

export const metadata: Metadata = { title: 'Sales — SOUS SOL Admin' }

const euro = (cents: number) => (cents / 100).toLocaleString('de-AT', { style: 'currency', currency: 'EUR' })
const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v)

type ShopRow = { total_amount_cents: number; status: string; created_at: string; shop_order_items: Array<{ quantity: number; unit_price_cents: number; product_variants: unknown }> }
type TicketRow = { total_amount_cents: number; quantity: number; status: string; created_at: string; events: unknown }

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const supabase = await getAdminClient()
  if (!supabase) redirect('/admin/login')
  const range = parseRange((await searchParams).range)

  const [{ data: shopRows, error: shopError }, { data: ticketRows, error: ticketError }] = await Promise.all([
    supabase.from('shop_orders').select('total_amount_cents, status, created_at, shop_order_items(quantity, unit_price_cents, product_variants(products(name)))').in('status', ['paid', 'picked_up', 'refunded']),
    supabase.from('ticket_orders').select('total_amount_cents, quantity, status, created_at, events(title)').in('status', ['paid', 'refunded']),
  ])
  if (shopError || ticketError) throw new Error(`Could not load sales: ${(shopError ?? ticketError)!.message}`)

  const shop = (shopRows ?? []) as ShopRow[]
  const tickets = (ticketRows ?? []) as TicketRow[]
  // Gross revenue: paid and picked-up orders. Refunds are listed separately, not subtracted twice.
  const sales: Sale[] = [
    ...shop.filter((o) => o.status !== 'refunded').map((o) => ({ kind: 'shop' as const, cents: o.total_amount_cents, at: o.created_at })),
    ...tickets.filter((o) => o.status !== 'refunded').map((o) => ({ kind: 'ticket' as const, cents: o.total_amount_cents, at: o.created_at })),
  ]

  const now = new Date()
  const firstSale = sales.length ? new Date(Math.min(...sales.map((s) => new Date(s.at).getTime()))) : null
  const { start, end, previousStart } = periods(range, now, firstSale)
  const current = summarize(within(sales, start, end))
  const previous = previousStart ? summarize(within(sales, previousStart, start)) : null
  const inPeriod = (at: string) => new Date(at) >= start && new Date(at) < end
  const refunds = [...shop, ...tickets].filter((o) => o.status === 'refunded' && inPeriod(o.created_at)).reduce((sum, o) => sum + o.total_amount_cents, 0)

  // Best sellers in this period.
  const products = new Map<string, { quantity: number; cents: number }>()
  for (const order of shop.filter((o) => o.status !== 'refunded' && inPeriod(o.created_at))) {
    for (const item of order.shop_order_items) {
      const name = one(one(item.product_variants as { products: { name: string } | { name: string }[] | null } | null)?.products ?? null)?.name ?? 'Deleted product'
      const entry = products.get(name) ?? { quantity: 0, cents: 0 }
      entry.quantity += item.quantity
      entry.cents += item.quantity * item.unit_price_cents
      products.set(name, entry)
    }
  }
  const events = new Map<string, { quantity: number; cents: number }>()
  for (const order of tickets.filter((o) => o.status !== 'refunded' && inPeriod(o.created_at))) {
    const title = one(order.events as { title: string } | { title: string }[] | null)?.title ?? 'Deleted event'
    const entry = events.get(title) ?? { quantity: 0, cents: 0 }
    entry.quantity += order.quantity
    entry.cents += order.total_amount_cents
    events.set(title, entry)
  }

  const tiles = [
    { label: 'Total sales', value: euro(current.total), delta: change(current.total, previous?.total ?? null) },
    { label: 'Orders', value: String(current.orders), delta: change(current.orders, previous?.orders ?? null) },
    { label: 'Average order', value: euro(current.average), delta: change(current.average, previous?.average ?? null) },
    { label: 'Shop · Tickets', value: `${euro(current.shop)} · ${euro(current.ticket)}`, delta: null },
  ]

  return (
    <div className="max-w-5xl">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif italic text-3xl text-paper">Sales</h1>
        <Link href="/admin/shop?tab=ledger" className="py-3 text-sm text-ash underline">In-person sales, expenses & Excel →</Link>
      </div>

      <nav aria-label="Period" className="mb-10 flex flex-wrap gap-2">
        {RANGES.map((r) => (
          <Link
            key={r.value}
            href={r.value === '30d' ? '/admin/sales' : `/admin/sales?range=${r.value}`}
            aria-current={range === r.value ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center border px-4 font-sans text-[12px] tracking-[0.2em] uppercase transition-colors ${range === r.value ? 'border-paper bg-paper text-ink' : 'border-white/15 text-smoke hover:border-white/40 hover:text-paper'}`}
          >
            {r.label}
          </Link>
        ))}
      </nav>

      <div className="mb-12 grid grid-cols-2 gap-px bg-white/10 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="bg-ink p-5">
            <p className="font-sans text-[12px] tracking-[0.25em] text-mist uppercase">{tile.label}</p>
            <p className="mt-3 font-serif text-2xl text-paper tabular-nums sm:text-3xl">{tile.value}</p>
            {tile.delta !== null && (
              <p className="mt-2 font-sans text-[13px] text-smoke tabular-nums">
                {tile.delta > 0 ? '▲' : tile.delta < 0 ? '▼' : '•'} {Math.abs(tile.delta)}% <span className="text-mist">vs. previous {RANGES.find((r) => r.value === range)!.label}</span>
              </p>
            )}
          </div>
        ))}
      </div>

      <section className="mb-14">
        <h2 className="mb-5 font-sans text-[12px] tracking-[0.3em] text-mist uppercase">Sales over time · {range === '12m' || range === 'all' ? 'per month' : 'per day'}</h2>
        <SalesChart data={buckets(within(sales, start, end), range, start, end)} />
        <p className="mt-4 font-sans text-[13px] text-mist">
          Gross, before Stripe fees.{refunds > 0 && ` Refunded in this period: ${euro(refunds)} (not counted).`}
        </p>
      </section>

      <div className="grid gap-12 lg:grid-cols-2">
        {[
          { title: 'Top products', rows: products, unit: 'sold', empty: 'No shop sales in this period.' },
          { title: 'Tickets by event', rows: events, unit: 'tickets', empty: 'No ticket sales in this period.' },
        ].map(({ title, rows, unit, empty }) => (
          <section key={title}>
            <h2 className="mb-5 font-sans text-[12px] tracking-[0.3em] text-mist uppercase">{title}</h2>
            {rows.size === 0 ? <p className="font-sans text-sm text-mist">{empty}</p> : (
              <table className="w-full font-sans text-sm">
                <tbody className="divide-y divide-white/5">
                  {[...rows.entries()].sort((a, b) => b[1].cents - a[1].cents).map(([name, row]) => (
                    <tr key={name}>
                      <td className="py-3 pr-4 text-ash">{name}</td>
                      <td className="py-3 pr-4 text-right text-mist tabular-nums">{row.quantity} {unit}</td>
                      <td className="py-3 text-right text-paper tabular-nums">{euro(row.cents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}
