import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAdminUser } from '@/lib/admin'
import { RequestBodyError, readJsonBody } from '@/lib/request-body'
import { supabaseAdmin } from '@/lib/supabase/admin'

const stock = z.number().int().min(0).max(100_000).nullable()
const createSchema = z.object({ product_id: z.guid(), label: z.string().trim().min(1).max(50), stock })
const updateSchema = z.object({
  id: z.guid(),
  label: z.string().trim().min(1).max(50).optional(),
  stock: stock.optional(),
  is_active: z.boolean().optional(),
})

async function parse(request: NextRequest) {
  try {
    return { body: await readJsonBody(request, 4 * 1024) }
  } catch (error) {
    return { error: error instanceof RequestBodyError ? error.status : 400 }
  }
}

export async function POST(request: NextRequest) {
  if (!(await getAdminUser())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const result = await parse(request)
  if ('error' in result) return NextResponse.json({ error: 'Ungültige Anfrage.' }, { status: result.error })
  const parsed = createSchema.safeParse(result.body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  const { data, error } = await supabaseAdmin.from('product_variants').insert(parsed.data).select().single()
  if (error) return NextResponse.json({ error: 'Fehler beim Speichern.' }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}

export async function PATCH(request: NextRequest) {
  if (!(await getAdminUser())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const result = await parse(request)
  if ('error' in result) return NextResponse.json({ error: 'Ungültige Anfrage.' }, { status: result.error })
  const parsed = updateSchema.safeParse(result.body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  const { id, ...updates } = parsed.data
  const { data, error } = await supabaseAdmin.from('product_variants').update(updates).eq('id', id).select().single()
  if (error) return NextResponse.json({ error: 'Fehler beim Speichern.' }, { status: 500 })
  return NextResponse.json(data)
}
