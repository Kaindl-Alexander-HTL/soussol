import { z } from 'zod'
import { getAdminClient } from '@/lib/admin'
import { readJsonBody } from '@/lib/request-body'

const note = z.string().trim().max(500)
const schema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('sale'), id: z.guid(), variant: z.guid(), price: z.int().positive(), method: z.enum(['Cash', 'Stripe', 'Other']), note }),
  z.object({ kind: z.literal('entry'), id: z.guid(), date: z.iso.date(), category: z.string().trim().min(1).max(80), cents: z.int().min(-9999999).max(9999999).refine(n => n !== 0), note }),
  z.object({ kind: z.literal('void'), id: z.guid(), source: z.enum(['Manual', 'In person']) }),
])

export async function POST(request: Request) {
  const db = await getAdminClient()
  if (!db) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = schema.safeParse(await readJsonBody(request, 4096).catch(() => null))
  if (!parsed.success) return Response.json({ error: 'Check the sale or entry details.' }, { status: 400 })
  const body = parsed.data
  const { id } = body
  const result = body.kind === 'sale'
    ? await db.rpc('record_counter_sale', { p_id: id, p_variant: body.variant, p_price: body.price, p_method: body.method, p_note: body.note })
    : body.kind === 'entry'
      ? await db.from('ledger_entries').insert({ id, entry_date: body.date, category: body.category, amount_cents: body.cents, note: body.note })
      : body.source === 'Manual'
        ? await db.from('ledger_entries').update({ voided_at: new Date().toISOString() }).eq('id', id).is('voided_at', null).select('id').single()
        : await db.from('shop_orders').update({ status: 'failed', picked_up_at: null }).eq('id', id)
          .not('in_person_method', 'is', null).is('stripe_checkout_session_id', null).eq('status', 'picked_up').select('id').single()

  if (result.error) {
    const message = result.error.code === '23505' ? 'Already recorded. Refresh to see the entry.'
      : result.error.message.includes('shop:') ? 'Size or price changed. Refresh and check availability.'
      : 'Could not save. Refresh and check your entries.'
    return Response.json({ error: message }, { status: 409 })
  }
  return Response.json({ ok: true })
}
