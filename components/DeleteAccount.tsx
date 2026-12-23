'use client'

import { useState } from 'react'
import { errorMessage } from '@/lib/form-error'

export function DeleteAccount({ hasPassword }: { hasPassword: boolean }) {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (loading) return
    setLoading(true)
    setError('')
    const response = await fetch('/api/member', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(hasPassword ? { password } : {}),
    }).catch(() => null)
    if (!response?.ok) {
      const json = await response?.json().catch(() => ({}))
      setError(errorMessage(json?.error, 'Could not delete your account. Check your connection and try again.'))
      setLoading(false)
      return
    }
    localStorage.clear()
    // Full reload, so nothing of the old session stays in the router cache.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/')
  }

  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className="btn-secondary">Delete account</button>
  }

  return (
    <form onSubmit={submit} className="max-w-sm">
      <p className="mb-5 font-sans text-sm leading-relaxed text-paper">This cannot be undone. Your access ends right away.</p>
      {hasPassword && (
        <div className="mb-6 flex flex-col gap-2">
          <label htmlFor="delete-password" className="font-sans text-[13px] text-smoke">Confirm with your password</label>
          <input id="delete-password" type="password" autoComplete="current-password" autoFocus required value={password} onChange={(e) => setPassword(e.target.value)} disabled={loading}
            className="border-b border-white/30 bg-transparent py-2 font-sans text-sm text-spark outline-none focus:border-white/70" />
        </div>
      )}
      {error && <p role="alert" className="mb-5 font-sans text-[13px] text-ash">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={loading || (hasPassword && !password)} className="btn-primary">{loading ? 'Deleting …' : 'Delete for good'}</button>
        <button type="button" onClick={() => { setOpen(false); setPassword(''); setError('') }} disabled={loading} className="btn-secondary">Keep account</button>
      </div>
    </form>
  )
}
