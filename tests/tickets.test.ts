import test from 'node:test'
import assert from 'node:assert/strict'

import {
  checkoutEventAction,
  getRemainingTicketSpots,
  isCheckoutUrlAllowed,
} from '../lib/tickets.ts'

test('paid checkout completion fulfills an order', () => {
  assert.equal(checkoutEventAction('checkout.session.completed', 'paid'), 'fulfill')
})

test('unpaid checkout completion waits for the asynchronous result', () => {
  assert.equal(checkoutEventAction('checkout.session.completed', 'unpaid'), 'ignore')
})

test('asynchronous payment success fulfills and failure releases an order', () => {
  assert.equal(checkoutEventAction('checkout.session.async_payment_succeeded', 'paid'), 'fulfill')
  assert.equal(checkoutEventAction('checkout.session.async_payment_failed', 'unpaid'), 'fail')
  assert.equal(checkoutEventAction('checkout.session.expired', 'unpaid'), 'fail')
})

test('remaining capacity counts pending reservations and paid orders in spots', () => {
  assert.equal(
    getRemainingTicketSpots(12, 3, [
      { quantity: 2, status: 'pending' },
      { quantity: 1, status: 'paid' },
      { quantity: 4, status: 'failed' },
    ]),
    3,
  )
})

test('unlimited ticket types have no remaining limit', () => {
  assert.equal(getRemainingTicketSpots(null, 2, [{ quantity: 100, status: 'paid' }]), null)
})

test('only Stripe-hosted HTTPS checkout URLs can be returned to the browser', () => {
  assert.equal(isCheckoutUrlAllowed('https://checkout.stripe.com/c/pay/cs_test_123'), true)
  assert.equal(isCheckoutUrlAllowed('https://example.com/phishing'), false)
  assert.equal(isCheckoutUrlAllowed('javascript:alert(1)'), false)
  assert.equal(isCheckoutUrlAllowed(null), false)
})
