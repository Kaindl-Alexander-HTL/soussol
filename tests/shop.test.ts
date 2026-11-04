import test from 'node:test'
import assert from 'node:assert/strict'

import { orderNumber, remainingStock, reserveErrorResponse } from '../lib/shop.ts'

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
