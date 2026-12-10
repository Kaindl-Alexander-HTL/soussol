import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAdminUser } from '@/lib/admin'
import { archiveObjectPath } from '@/lib/archive-media'
import { RequestBodyError, readJsonBody } from '@/lib/request-body'
import { deleteBlocker } from '@/lib/shop'
import { supabaseAdmin } from '@/lib/supabase/admin'
import type { ShopOrderStatus } from '@/lib/types'

const fields = {
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable(),
  price_cents: z.number().int().min(50).max(1_000_000),
  status: z.enum(['draft', 'teaser', 'live', 'sold_out']),
  sort_order: z.number().int().min(-1000).max(1000),
  // Bucket-relative paths from /api/admin/upload only — never arbitrary URLs.
  images: z.array(z.string().max(300).refine((v) => archiveObjectPath(v) === v)).max(12),
  model_images: z.array(z.string().max(300).refine((v) => archiveObjectPath(v) === v)).max(12),
}
const createSchema = z.object({ name: fields.name, price_cents: fields.price_cents, description: fields.description.optional(), images: fields.images.optional() })
const updateSchema = z.object({ id: z.guid() }).extend(z.object(fields).partial().shape)
const deleteSchema = z.object({ id: z.guid() })

async function parse(request: NextRequest) {
  try {
    return { body: await readJsonBody(request, 16 * 1024) }
  } catch (error) {
    return { error: error instanceof RequestBodyError ? error.status : 400 }
  }
}

async function handle(request: NextRequest, schema: z.ZodType) {
  if (!(await getAdminUser())) return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  const result = await parse(request)
  if ('error' in result) return { response: NextResponse.json({ error: 'Invalid request.' }, { status: result.error }) }
  const parsed = schema.safeParse(result.body)
  if (!parsed.success) return { response: NextResponse.json({ error: parsed.error.flatten() }, { status: 400 }) }
  return { data: parsed.data as Record<string, unknown> }
}

export async function POST(request: NextRequest) {
  const r = await handle(request, createSchema)
  if (r.response) return r.response
  const { data, error } = await supabaseAdmin.from('products').insert(r.data).select().single()
  if (error) return NextResponse.json({ error: 'Could not save.' }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}

export async function PATCH(request: NextRequest) {
  const r = await handle(request, updateSchema)
  if (r.response) return r.response
  const { id, ...updates } = r.data
  const { data, error } = await supabaseAdmin.from('products').update(updates).eq('id', id as string).select().single()
  if (error) return NextResponse.json({ error: 'Could not save.' }, { status: 500 })
  return NextResponse.json(data)
}

export async function DELETE(request: NextRequest) {
  const r = await handle(request, deleteSchema)
  if (r.response) return r.response
  const id = r.data.id as string

  // Orders that contain one of this product's sizes.
  const { data: items, error: itemsError } = await supabaseAdmin
    .from('shop_order_items')
    .select('order_id, product_variants!inner(product_id), shop_orders!inner(status, created_at)')
    .eq('product_variants.product_id', id)
  if (itemsError) return NextResponse.json({ error: 'Could not delete.' }, { status: 500 })
  const orders = new Map<string, { status: ShopOrderStatus; created_at: string }>()
  for (const item of items ?? []) {
    const order = Array.isArray(item.shop_orders) ? item.shop_orders[0] : item.shop_orders
    if (order) orders.set(item.order_id, order as { status: ShopOrderStatus; created_at: string })
  }

  const blocker = deleteBlocker([...orders.values()])
  if (blocker === 'sold') {
    return NextResponse.json({ error: 'This piece was sold — the orders still need it. Set it to Draft to hide it.' }, { status: 409 })
  }
  if (blocker === 'checkout') {
    return NextResponse.json({ error: 'Someone is paying for this piece right now. Try again in 30 minutes.' }, { status: 409 })
  }
  // Abandoned and failed checkouts go with it (their items would block the delete).
  if (orders.size) {
    const { error: cleanupError } = await supabaseAdmin.from('shop_orders').delete().in('id', [...orders.keys()]).in('status', ['pending', 'failed'])
    if (cleanupError) return NextResponse.json({ error: 'Could not delete.' }, { status: 500 })
  }

  const { error } = await supabaseAdmin.from('products').delete().eq('id', id)
  if (error?.code === '23503') {
    return NextResponse.json({ error: 'This piece has orders — set it to Draft to hide it.' }, { status: 409 })
  }
  if (error) return NextResponse.json({ error: 'Could not delete.' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
