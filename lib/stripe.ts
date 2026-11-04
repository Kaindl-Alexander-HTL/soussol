import 'server-only'

import Stripe from 'stripe'

let client: Stripe | undefined

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) throw new Error('STRIPE_SECRET_KEY fehlt')

  client ??= new Stripe(key, { apiVersion: '2026-08-26.dahlia' })
  return client
}
