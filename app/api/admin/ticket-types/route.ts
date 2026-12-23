import { revalidateTag } from 'next/cache'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAdminUser } from '@/lib/admin'
import { RequestBodyError, readJsonBody } from '@/lib/request-body'
import { supabaseAdmin } from '@/lib/supabase/admin'

const createSchema = z.object({
  event_id: z.guid(),
  name: z.string().trim().min(1).max(255),
  price_cents: z.number().int().min(50).max(1_000_000),
  capacity_per_ticket: z.number().int().min(1).max(100).default(1),
  max_tickets: z.number().int().min(1).max(100_000).nullable().optional(),
})
const updateSchema = z.object({
  id: z.guid(),
  name: z.string().trim().min(1).max(255).optional(),
  price_cents: z.number().int().min(50).max(1_000_000).optional(),
  capacity_per_ticket: z.number().int().min(1).max(100).optional(),
  max_tickets: z.number().int().min(1).max(100_000).nullable().optional(),
  is_active: z.boolean().optional(),
})

async function parse(request: NextRequest) {
  try {
    return { body: await readJsonBody(request, 8 * 1024) }
  } catch (error) {
    return { error: error instanceof RequestBodyError ? error.status : 400 }
  }
}

export async function POST(request: NextRequest) {
  if (!(await getAdminUser())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const result = await parse(request)
  if ('error' in result) return NextResponse.json({ error: 'Invalid request.' }, { status: result.error })
  const parsed = createSchema.safeParse(result.body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  const { data, error } = await supabaseAdmin.from('ticket_types').insert(parsed.data).select().single()
  if (error) return NextResponse.json({ error: 'Could not save.' }, { status: 500 })
  revalidateTag('events', { expire: 0 })
  return NextResponse.json(data, { status: 201 })
}

export async function PATCH(request: NextRequest) {
  if (!(await getAdminUser())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const result = await parse(request)
  if ('error' in result) return NextResponse.json({ error: 'Invalid request.' }, { status: result.error })
  const parsed = updateSchema.safeParse(result.body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  const { id, ...updates } = parsed.data
  const { data, error } = await supabaseAdmin.from('ticket_types').update(updates).eq('id', id).select().single()
  if (error) return NextResponse.json({ error: 'Could not save.' }, { status: 500 })
  revalidateTag('events', { expire: 0 })
  return NextResponse.json(data)
}
