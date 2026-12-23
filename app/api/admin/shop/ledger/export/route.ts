import { getAdminClient } from '@/lib/admin'
import { exportLedger, type LedgerRow } from '@/lib/ledger-export'
import { formatVienna } from '@/lib/date-time'

export async function GET() {
  const db = await getAdminClient()
  if (!db) return new Response('Unauthorized', { status: 401 })
  const rows: LedgerRow[] = []
  while (true) {
    const { data, error } = await db.from('sales_ledger').select('*')
      .order('entry_date', { ascending: false }).order('line_id').range(rows.length, rows.length + 499)
    if (error) return new Response('Could not load the ledger.', { status: 500 })
    if (!data.length) break
    rows.push(...data)
  }
  const date = formatVienna(new Date().toISOString(), 'yyyy-MM-dd')
  return new Response(new Uint8Array(await exportLedger(rows)), { headers: {
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="sous-sol-${date}.xlsx"`,
    'Cache-Control': 'private, no-store',
  } })
}
