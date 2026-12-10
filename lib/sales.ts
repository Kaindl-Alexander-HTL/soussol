// Revenue numbers for the admin Sales page. Pure functions so they can be tested without a database.

export type Sale = { kind: 'shop' | 'ticket'; cents: number; at: string }
export type SalesRange = '7d' | '30d' | '90d' | '12m' | 'all'
export type Bucket = { key: string; label: string; shop: number; ticket: number }

export const RANGES: Array<{ value: SalesRange; label: string }> = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '12m', label: '12 months' },
  { value: 'all', label: 'All time' },
]

const DAYS: Record<Exclude<SalesRange, '12m' | 'all'>, number> = { '7d': 7, '30d': 30, '90d': 90 }
const DAY_MS = 24 * 60 * 60 * 1000

// Calendar day / month in Linz, not UTC — a sale at 00:30 belongs to that night's date here.
const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(d)
const monthKey = (d: Date) => dayKey(d).slice(0, 7)

export function parseRange(value: string | undefined): SalesRange {
  return RANGES.some((r) => r.value === value) ? (value as SalesRange) : '30d'
}

// [start, end) of the current period and the one before it (for the % change). 'all' has no previous period.
export function periods(range: SalesRange, now: Date, firstSale: Date | null) {
  if (range === 'all') {
    const start = firstSale ?? now
    return { start, end: now, previousStart: null as Date | null }
  }
  const length = range === '12m' ? 365 * DAY_MS : DAYS[range] * DAY_MS
  const start = new Date(now.getTime() - length)
  return { start, end: now, previousStart: new Date(start.getTime() - length) }
}

export function within(sales: Sale[], start: Date, end: Date) {
  return sales.filter((s) => {
    const t = new Date(s.at).getTime()
    return t >= start.getTime() && t < end.getTime()
  })
}

export function summarize(sales: Sale[]) {
  const total = sales.reduce((sum, s) => sum + s.cents, 0)
  return {
    total,
    orders: sales.length,
    average: sales.length ? Math.round(total / sales.length) : 0,
    shop: sales.filter((s) => s.kind === 'shop').reduce((sum, s) => sum + s.cents, 0),
    ticket: sales.filter((s) => s.kind === 'ticket').reduce((sum, s) => sum + s.cents, 0),
  }
}

// Percent change, or null when there is nothing to compare against.
export function change(current: number, previous: number | null): number | null {
  if (previous === null || previous === 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

// One bar per day (up to 90 days) or per month (12 months, all time); empty days stay in as zero.
export function buckets(sales: Sale[], range: SalesRange, start: Date, end: Date): Bucket[] {
  const monthly = range === '12m' || range === 'all'
  const out = new Map<string, Bucket>()
  if (monthly) {
    const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1))
    while (cursor < end) {
      const key = monthKey(new Date(cursor.getTime() + 15 * DAY_MS))
      out.set(key, { key, label: new Date(cursor.getTime() + 15 * DAY_MS).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'Europe/Vienna' }), shop: 0, ticket: 0 })
      cursor.setUTCMonth(cursor.getUTCMonth() + 1)
    }
  } else {
    for (let t = start.getTime() + DAY_MS; t <= end.getTime(); t += DAY_MS) {
      const d = new Date(t)
      const key = dayKey(d)
      out.set(key, { key, label: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/Vienna' }), shop: 0, ticket: 0 })
    }
  }
  for (const sale of sales) {
    const bucket = out.get(monthly ? monthKey(new Date(sale.at)) : dayKey(new Date(sale.at)))
    if (bucket) bucket[sale.kind] += sale.cents
  }
  return [...out.values()]
}
