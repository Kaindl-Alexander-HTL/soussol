'use client'

import { useState } from 'react'

export function WithdrawalForm() {
  const [review, setReview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState('')
  const input = 'block w-full border-b border-white/40 bg-transparent py-2 text-base text-paper'
  if (receipt) return <p role="status" className="my-8 border border-white/30 p-5">{receipt}</p>
  return <form className="my-8 space-y-5" onSubmit={async e => {
    e.preventDefault()
    if (!review) return setReview(true)
    if (busy) return
    const data = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/shop/withdraw', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      const result = await response.json()
      if (!response.ok) return setError(result.error + ' Please try again or use the contact details below.')
      setReceipt(`Withdrawal received at ${new Date(result.received).toLocaleString()}. ${result.confirmed ? 'Confirmation sent by email.' : 'Confirmation email failed. Please keep this receipt and contact us for a copy.'}`)
    } catch {
      setError('Delivery could not be confirmed. Please use the contact details below.')
    } finally {
      setBusy(false)
    }
  }}>
    <label className="block">Full name<input className={input} name="name" autoComplete="name" required maxLength={200} readOnly={review} /></label>
    <label className="block">Order number or purchase details<input className={input} name="reference" required maxLength={200} readOnly={review} /></label>
    <label className="block">Confirmation email<input className={input} type="email" name="email" autoComplete="email" required maxLength={254} readOnly={review} /></label>
    {review && <p>I withdraw from the purchase contract identified above.</p>}
    <button disabled={busy} className="min-h-11 bg-paper px-5 text-ink">{busy ? 'Sending…' : review ? 'Confirm withdrawal' : 'Review withdrawal'}</button>
    {review && <button type="button" className="ml-4 min-h-11 underline" disabled={busy} onClick={() => setReview(false)}>Edit</button>}
    {error && <p role="alert">{error}</p>}
  </form>
}
