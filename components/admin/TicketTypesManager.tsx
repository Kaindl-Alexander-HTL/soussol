'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { errorMessage } from '@/lib/form-error'
import type { TicketType } from '@/lib/types'

export function TicketTypesManager({ eventId, initial }: { eventId: string; initial: TicketType[] }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [capacity, setCapacity] = useState('1')
  const [maximum, setMaximum] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function call(method: 'POST' | 'PATCH', payload: object) {
    setLoading(true)
    setError('')
    const response = await fetch('/api/admin/ticket-types', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    const json = await response.json().catch(() => ({}))
    setLoading(false)
    if (!response.ok) { setError(errorMessage(json.error, 'Could not save.')); return false }
    router.refresh()
    return true
  }

  async function create() {
    const cents = Math.round(Number(price.replace(',', '.')) * 100)
    if (await call('POST', { event_id: eventId, name, price_cents: cents, capacity_per_ticket: Number(capacity), max_tickets: maximum ? Number(maximum) : null })) {
      setName(''); setPrice(''); setCapacity('1'); setMaximum('')
    }
  }

  return (
    <section className="mt-16">
      <h2 className="mb-5 font-sans text-[12px] tracking-[0.3em] text-mist uppercase">Ticket typeen ({initial.length})</h2>
      <div className="mb-8 flex flex-col divide-y divide-white/5">
        {initial.map((type) => (
          <div key={type.id} className="flex flex-wrap items-center gap-4 py-3">
            <span className={`flex-1 font-sans text-sm ${type.is_active ? 'text-ash' : 'text-white/50 line-through'}`}>{type.name}</span>
            <span className="font-sans text-[13px] text-mist">{(type.price_cents / 100).toFixed(2).replace('.', ',')} € · {type.capacity_per_ticket} {type.capacity_per_ticket === 1 ? 'Spot' : 'Spots'}{type.max_tickets ? ` · max. ${type.max_tickets}` : ''}</span>
            <button type="button" disabled={loading} onClick={() => call('PATCH', { id: type.id, is_active: !type.is_active })} className="font-sans text-[12px] tracking-[0.2em] text-mist uppercase hover:text-ash disabled:opacity-30">{type.is_active ? 'Deactivate' : 'Activate'}</button>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className={inputClass} />
        <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price in €" inputMode="decimal" className={inputClass} />
        <input value={capacity} onChange={(e) => setCapacity(e.target.value)} type="number" min={1} placeholder="Spots per ticket" className={inputClass} />
        <input value={maximum} onChange={(e) => setMaximum(e.target.value)} type="number" min={1} placeholder="Max. spots (optional)" className={inputClass} />
      </div>
      {error && <p role="alert" className="mt-4 font-sans text-[13px] text-white/50">{error}</p>}
      <button type="button" onClick={create} disabled={loading || !name || !price} className="mt-5 font-sans text-[12px] tracking-[0.2em] text-mist uppercase hover:text-ash disabled:opacity-30">{loading ? '…' : '+ Add ticket type'}</button>
    </section>
  )
}

const inputClass = 'w-full border-b border-white/30 bg-transparent py-2 font-sans text-sm text-spark outline-none focus:border-white/35'
