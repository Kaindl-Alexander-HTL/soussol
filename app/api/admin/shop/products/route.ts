import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAdminUser } from '@/lib/admin'
import { archiveObjectPath } from '@/lib/archive-media'
import { RequestBodyError, readJsonBody } from '@/lib/request-body'
import { supabaseAdmin } from '@/lib/supabase/admin'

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
  const { error } = await supabaseAdmin.from('products').delete().eq('id', r.data.id as string)
  // FK from shop_order_items blocks deleting sold products — archive them via status instead.
  if (error?.code === '23503') {
    return NextResponse.json({ error: 'This product has orders — set its status to draft.' }, { status: 409 })
  }
  if (error) return NextResponse.json({ error: 'Could not delete.' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
