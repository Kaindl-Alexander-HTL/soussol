'use client'

import { useMemo, useRef, useState } from 'react'
import { errorMessage } from '@/lib/form-error'
import { useBackFromCheckout } from '@/lib/use-back-from-checkout'

export type TicketTypeWithAvailability = {
  id: string
  name: string
  price_cents: number
  capacity_per_ticket: number
  remaining: number | null
}

export function TicketPurchaseForm({ eventId, ticketTypes }: { eventId: string; ticketTypes: TicketTypeWithAvailability[] }) {
  const available = useMemo(
    () => ticketTypes.filter((type) => type.remaining === null || type.remaining >= type.capacity_per_ticket),
    [ticketTypes],
  )
  const [ticketTypeId, setTicketTypeId] = useState(available[0]?.id ?? '')
  const [quantity, setQuantity] = useState(1)
  const [buyerName, setBuyerName] = useState('')
  const [buyerEmail, setBuyerEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const lastOrderId = useRef<string | undefined>(undefined)
  useBackFromCheckout(() => setLoading(false))
  const selected = ticketTypes.find((type) => type.id === ticketTypeId)
  const maxQuantity = selected?.remaining === null
    ? 20
    : Math.min(20, Math.floor((selected?.remaining ?? 0) / (selected?.capacity_per_ticket ?? 1)))

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (loading || !ticketTypeId) return
    setLoading(true)
    setError('')

    const response = await fetch('/api/tickets/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_id: eventId,
        ticket_type_id: ticketTypeId,
        quantity,
        buyer_name: buyerName,
        buyer_email: buyerEmail,
        replaces: lastOrderId.current,
      }),
    }).catch(() => null)
    const json = await response?.json().catch(() => ({}))
    if (!response?.ok || typeof json.url !== 'string') {
      setError(errorMessage(json?.error, 'Could not start checkout. Check your connection and try again.'))
      setLoading(false)
      return
    }
    lastOrderId.current = json.order_id
    window.location.assign(json.url)
  }

  return (
    <div className="border-t border-white/8 pt-12">
      <p className="mb-8 font-sans text-[12px] tracking-[0.3em] text-mist uppercase">Tickets</p>
      {!available.length ? (
        <p className="font-sans text-sm text-mist">Sold out.</p>
      ) : (
        <form onSubmit={submit} className="flex max-w-sm flex-col gap-7">
          <div className="flex flex-col gap-2">
            <span className={labelClass}>Ticket type *</span>
            {ticketTypes.map((type) => {
              const soldOut = type.remaining !== null && type.remaining < type.capacity_per_ticket
              return (
                <button key={type.id} type="button" disabled={soldOut || loading} onClick={() => { setTicketTypeId(type.id); setQuantity(1) }}
                  className={`flex items-center justify-between border px-3 py-2 text-left font-sans text-sm transition-colors disabled:opacity-30 ${ticketTypeId === type.id ? 'border-white/40 text-spark' : 'border-white/10 text-mist hover:border-white/25'}`}>
                  <span>{type.name}</span>
                  <span className="text-[13px]">{(type.price_cents / 100).toFixed(2).replace('.', ',')} €{soldOut ? ' · Sold out' : ''}</span>
                </button>
              )
            })}
          </div>
          <label className="flex flex-col gap-2"><span className={labelClass}>Quantity *</span><input type="number" min={1} max={maxQuantity} value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(maxQuantity, Number(e.target.value) || 1)))} disabled={loading} className={inputClass} /></label>
          <label className="flex flex-col gap-2"><span className={labelClass}>Name *</span><input required maxLength={200} value={buyerName} onChange={(e) => setBuyerName(e.target.value)} disabled={loading} className={inputClass} /></label>
          <label className="flex flex-col gap-2"><span className={labelClass}>Email *</span><input type="email" required maxLength={200} value={buyerEmail} onChange={(e) => setBuyerEmail(e.target.value)} disabled={loading} className={inputClass} /></label>
          {error && <p role="alert" className="font-sans text-[13px] text-white/50">{error}</p>}
          <button type="submit" disabled={loading || !ticketTypeId} className="text-left btn-primary">
            {loading ? 'Redirecting …' : 'Pay →'}
          </button>
        </form>
      )}
    </div>
  )
}

const labelClass = 'font-sans text-[12px] tracking-[0.25em] text-mist uppercase'
const inputClass = 'w-full border-b border-white/30 bg-transparent py-2 font-sans text-sm font-light text-spark outline-none transition-colors focus:border-white/35'
