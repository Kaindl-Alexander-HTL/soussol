import test from 'node:test'
import assert from 'node:assert/strict'

import { buckets, change, parseRange, periods, summarize, within, type Sale } from '../lib/sales.ts'

const now = new Date('2026-12-10T12:00:00Z')
const sales: Sale[] = [
  { kind: 'shop', cents: 3500, at: '2026-12-09T10:00:00Z' },
  { kind: 'ticket', cents: 1500, at: '2026-12-09T23:30:00Z' }, // 00:30 on the 10th in Linz
  { kind: 'shop', cents: 6500, at: '2026-11-01T10:00:00Z' },
]

test('unknown ranges fall back to 30 days', () => {
  assert.equal(parseRange('7d'), '7d')
  assert.equal(parseRange('nonsense'), '30d')
  assert.equal(parseRange(undefined), '30d')
})

test('summary adds up totals, orders, average and the shop/ticket split', () => {
  assert.deepEqual(summarize(sales), { total: 11500, orders: 3, average: 3833, shop: 10000, ticket: 1500 })
  assert.deepEqual(summarize([]), { total: 0, orders: 0, average: 0, shop: 0, ticket: 0 })
})

test('change is null without a previous value to compare to', () => {
  assert.equal(change(150, 100), 50)
  assert.equal(change(50, 100), -50)
  assert.equal(change(100, 0), null)
  assert.equal(change(100, null), null)
})

test('daily buckets use Linz dates and keep empty days', () => {
  const { start, end } = periods('7d', now, null)
  const days = buckets(within(sales, start, end), '7d', start, end)
  assert.equal(days.length, 7)
  assert.equal(days.at(-1)?.key, '2026-12-10')
  assert.equal(days.find((d) => d.key === '2026-12-09')?.shop, 3500)
  assert.equal(days.find((d) => d.key === '2026-12-10')?.ticket, 1500)
  assert.equal(days[0].shop + days[0].ticket, 0)
})

test('monthly buckets for 12 months', () => {
  const { start, end } = periods('12m', now, null)
  const months = buckets(within(sales, start, end), '12m', start, end)
  assert.ok(months.length >= 12 && months.length <= 13)
  assert.equal(months.find((m) => m.key === '2026-11')?.shop, 6500)
})

test('the previous period is as long as the current one', () => {
  const { start, previousStart } = periods('30d', now, null)
  assert.equal(start.getTime() - previousStart!.getTime(), 30 * 24 * 60 * 60 * 1000)
  assert.equal(periods('all', now, null).previousStart, null)
})
