'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { parseEuro } from '@/lib/money'
import type { LedgerRow } from '@/lib/ledger-export'

const input = 'mt-1 block min-h-11 w-full border-b border-white/30 bg-ink px-1 text-base text-paper focus:border-paper'
const button = 'min-h-11 border border-paper bg-paper px-5 text-sm text-ink disabled:opacity-40'
const euro = (cents: number) => (cents / 100).toLocaleString('de-AT', { style: 'currency', currency: 'EUR' })
type Piece = { name: string; price: number; sizes: { id: string; label: string; remaining: number | null }[] }

export function ShopLedger({ pieces, entries, today }: { pieces: Piece[]; entries: LedgerRow[]; today: string }) {
  const router = useRouter()
  const [pending, refresh] = useTransition()
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [index, setIndex] = useState(0)
  const request = useRef({ key: '', id: '' })
  const busy = saving || pending
  const piece = pieces[index] ?? pieces[0]

  async function save(payload: object, success: string) {
    if (busy) return false
    const key = JSON.stringify(payload)
    if (request.current.key !== key) request.current = { key, id: crypto.randomUUID() }
    setSaving(true)
    setMessage('')
    try {
      const response = await fetch('/api/admin/shop/ledger', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: request.current.id, ...payload }),
      })
      if (!response.ok) {
        setMessage((await response.json()).error || 'Could not save.')
        return false
      }
      request.current.key = ''
      setMessage(success)
      refresh(() => router.refresh())
      return true
    } catch {
      setMessage('Connection lost. Check the ledger before retrying.')
      return false
    } finally {
      setSaving(false)
    }
  }

  return <section className="space-y-8 font-sans text-sm text-ash">
    <div className="grid gap-10 md:grid-cols-2">
      <div>
        <h2 className="mb-2 font-serif text-2xl italic text-paper">Sold in person</h2>
        <p>Already paid and handed over. Each tap records one sale at the shop price. No charge is made.</p>
        {!piece ? <p className="mt-5">Add a live product with an active size first.</p> :
          <form key={piece.name + index} className="mt-4 space-y-4" onSubmit={async e => {
            e.preventDefault()
            const form = e.currentTarget
            const submitter = (e.nativeEvent as SubmitEvent).submitter
            const data = new FormData(form)
            const size = piece.sizes.find(s => s.id === submitter?.getAttribute('value'))
            if (!size) return
            if (await save({ kind: 'sale', variant: size.id, price: piece.price, method: data.get('method'), note: data.get('note') },
              `Recorded · ${piece.name} / ${size.label} · ${euro(piece.price)}`)) {
              (form.elements.namedItem('note') as HTMLInputElement).value = ''
            }
          }}>
            <label className="block">Product<select className={input} value={pieces.indexOf(piece)} disabled={busy} onChange={e => setIndex(Number(e.target.value))}>
              {pieces.map((p, i) => <option key={i} value={i}>{p.name} · {euro(p.price)}</option>)}
            </select></label>
            <label className="block">Paid by<select name="method" className={input} disabled={busy}>
              <option>Cash</option><option>Stripe</option><option>Other</option>
            </select></label>
            <label className="block">Note (optional)<input name="note" maxLength={500} className={input} disabled={busy} /></label>
            <button type="submit" disabled hidden aria-hidden="true" />
            {piece.sizes.map(s => <div key={s.id} className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <span className="break-all">{s.label} · {s.remaining === null ? 'unlimited' : s.remaining + ' left'}</span>
              <button name="variant" value={s.id} disabled={busy || s.remaining === 0} className={button} aria-label={`Record one ${piece.name}, ${s.label}`}>+1 sold</button>
            </div>)}
          </form>}
      </div>
      <div>
        <h2 className="mb-2 font-serif text-2xl italic text-paper">Other income & expenses</h2>
        <p>Use this for drinks, supplies or other costs. These entries only affect the ledger.</p>
        <form className="mt-4 space-y-4" onSubmit={async e => {
          e.preventDefault()
          const form = e.currentTarget
          const data = new FormData(form)
          const cents = parseEuro(String(data.get('amount')))
          if (!cents) return setMessage('Enter a positive amount, e.g. 12,50.')
          if (await save({ kind: 'entry', date: data.get('date'), category: data.get('category'), note: data.get('note'),
            cents: data.get('type') === 'Expense' ? -cents : cents }, 'Entry saved.')) form.reset()
        }}>
          <div className="grid grid-cols-2 gap-4">
            <label>Type<select className={input} name="type"><option>Income</option><option>Expense</option></select></label>
            <label>Date<input className={input} type="date" name="date" defaultValue={today} required /></label>
          </div>
          <label className="block">Category<input className={input} name="category" placeholder="Drinks" required maxLength={80} /></label>
          <label className="block">Amount (€)<input className={input} name="amount" inputMode="decimal" placeholder="0,00" required /></label>
          <label className="block">Note (optional)<input className={input} name="note" maxLength={500} /></label>
          <button disabled={busy} className={button}>Add entry</button>
        </form>
      </div>
    </div>
    <p role="status" className="fixed bottom-6 left-1/2 z-50 w-max max-w-[90vw] -translate-x-1/2 border border-white/30 bg-ink px-4 py-3 text-paper empty:hidden">{saving ? 'Saving…' : message}
      {!saving && message && <button className="ml-4 px-2" aria-label="Dismiss" onClick={() => setMessage('')}>×</button>}
    </p>
    <h2 className="font-serif text-2xl italic text-paper">Recent entries</h2>
    {!entries.length && <p>No entries yet.</p>}
    {entries.map(r => <div className="flex flex-wrap items-center gap-4 border-t border-white/15 pt-3" key={r.line_id}>
      <div className="min-w-0 flex-1 break-words">
        <p>{r.quantity && `${r.quantity} × `}{r.category} {r.size}</p>
        <p className="text-mist">{r.entry_date} · {r.channel} {r.method} {r.note && '· ' + r.note}</p>
      </div>
      <span className="tabular-nums">{euro(r.amount_cents)}</span>
      {['Manual','In person'].includes(r.channel) && <button className="min-h-11 underline" disabled={busy} onClick={() => {
        if (confirm(`Void ${r.category} ${r.size ?? ''} (${euro(r.amount_cents)})? No payment will be refunded.`))
          void save({ kind: 'void', source: r.channel, id: r.reference }, 'Entry voided.')
      }}>Void</button>}
    </div>)}
  </section>
}
