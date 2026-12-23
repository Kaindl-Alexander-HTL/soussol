import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAdminUser } from '@/lib/admin'
import { RequestBodyError, readJsonBody } from '@/lib/request-body'
import { supabaseAdmin } from '@/lib/supabase/admin'

// Pickup toggle only; payment states are owned by the Stripe webhook.
const schema = z.object({ id: z.guid(), picked_up: z.boolean() })

export async function PATCH(request: NextRequest) {
  if (!(await getAdminUser())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  let body: unknown
  try {
    body = await readJsonBody(request, 2 * 1024)
  } catch (error) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: error instanceof RequestBodyError ? error.status : 400 })
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const { id, picked_up } = parsed.data
  const { data, error } = await supabaseAdmin
    .from('shop_orders')
    .update(picked_up ? { status: 'picked_up', picked_up_at: new Date().toISOString() } : { status: 'paid', picked_up_at: null })
    .eq('id', id)
    .not('stripe_checkout_session_id', 'is', null)
    .eq('status', picked_up ? 'paid' : 'picked_up')
    .select('id, status')
    .maybeSingle()
  if (error) return NextResponse.json({ error: 'Could not save.' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Order is unpaid or has already changed.' }, { status: 409 })
  return NextResponse.json(data)
}
