import test from 'node:test'
import assert from 'node:assert/strict'

import { deleteBlocker, isSoldOut, orderNumber, remainingStock, reserveErrorResponse } from '../lib/shop.ts'

test('remaining stock counts pending, paid and picked-up pieces only', () => {
  assert.equal(
    remainingStock(10, [
      { quantity: 2, status: 'pending' },
      { quantity: 1, status: 'paid' },
      { quantity: 3, status: 'picked_up' },
      { quantity: 4, status: 'failed' },
      { quantity: 5, status: 'refunded' },
    ]),
    4,
  )
})

test('unlimited stock stays unlimited and oversold stock never goes negative', () => {
  assert.equal(remainingStock(null, [{ quantity: 99, status: 'paid' }]), null)
  assert.equal(remainingStock(1, [{ quantity: 3, status: 'paid' }]), 0)
})

test('order number is the first 8 hex chars, upper case', () => {
  assert.equal(orderNumber('3f2a9c1b-0000-4000-8000-000000000000'), '3F2A9C1B')
})

test('reservation errors map to client-safe answers', () => {
  assert.equal(reserveErrorResponse('shop:sold_out').status, 409)
  assert.equal(reserveErrorResponse('shop:not_member').status, 403)
  assert.equal(reserveErrorResponse('connection reset').status, 500)
})

test('a live piece is sold out once every size is used up or switched off', () => {
  assert.equal(isSoldOut('live', [{ is_active: true, remaining: 0 }, { is_active: false, remaining: 4 }]), true)
  assert.equal(isSoldOut('live', [{ is_active: true, remaining: 0 }, { is_active: true, remaining: 1 }]), false)
  assert.equal(isSoldOut('live', [{ is_active: true, remaining: null }]), false) // unlimited
  assert.equal(isSoldOut('sold_out', [{ is_active: true, remaining: 5 }]), true)
})

test('only real sales and open checkouts block deleting a product', () => {
  const now = new Date('2026-12-10T12:00:00Z')
  const at = (minutesAgo: number) => new Date(now.getTime() - minutesAgo * 60_000).toISOString()
  assert.equal(deleteBlocker([], now), null)
  assert.equal(deleteBlocker([{ status: 'failed', created_at: at(5) }, { status: 'pending', created_at: at(45) }], now), null)
  assert.equal(deleteBlocker([{ status: 'pending', created_at: at(10) }], now), 'checkout')
  assert.equal(deleteBlocker([{ status: 'picked_up', created_at: at(600) }], now), 'sold')
  assert.equal(deleteBlocker([{ status: 'refunded', created_at: at(600) }], now), 'sold')
})
