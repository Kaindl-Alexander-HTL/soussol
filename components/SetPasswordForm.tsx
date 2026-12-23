'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { BackButton } from '@/components/BackButton'
import { errorMessage } from '@/lib/form-error'

const MIN_LENGTH = 10 // mirrors PASSWORD_MIN_LENGTH in lib/password.ts (not imported: it pulls in node crypto)

export function SetPasswordForm({ email, hasPassword, needsCurrent, next = '/archive' }: { email: string; hasPassword: boolean; needsCurrent: boolean; next?: string }) {
  const router = useRouter()
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (password.length < MIN_LENGTH) return setError(`At least ${MIN_LENGTH} characters.`)
    if (password !== repeat) return setError('The passwords do not match.')
    setLoading(true)
    setError('')
    const response = await fetch('/api/member/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(needsCurrent ? { password, current_password: current } : { password }),
    })
    const json = await response.json().catch(() => ({}))
    if (!response.ok) {
      setError(errorMessage(json.error, 'Could not save password.'))
      setLoading(false)
      return
    }
    localStorage.setItem('soussol-login', 'password')
    router.push(next)
    router.refresh()
  }

  const inputClass = 'w-full border-b border-white/30 bg-transparent pb-2 font-sans text-sm text-spark placeholder-white/45 outline-none transition-colors focus:border-white/35 disabled:opacity-40'

  return (
    <div className="flex min-h-screen items-center justify-center px-6 pt-20 pb-28">
      <form onSubmit={submit} className="w-full max-w-xs">
        <BackButton fallback={next} className="mb-6" />
        <h1 className="font-serif italic text-3xl text-paper">{hasPassword ? 'New password.' : 'Set a password.'}</h1>
        <p className="mt-3 font-sans text-[12px] leading-relaxed text-smoke">
          {hasPassword
            ? 'This logs out all other devices. Forgot your old password? Log out and choose “Forgot password / access?” on the login page.'
            : 'You can then log in with your email and password. The code from the email will stop working.'}
        </p>
        {/* Hidden username field so password managers save the right account */}
        <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
        <div className="mt-10 flex flex-col gap-6">
          {needsCurrent && (
            <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Current password" autoComplete="current-password" autoFocus disabled={loading} className={inputClass} aria-label="Current password" />
          )}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`Password (min. ${MIN_LENGTH} characters)`} autoComplete="new-password" autoFocus={!needsCurrent} disabled={loading} className={inputClass} aria-label="New password" />
          <input type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} placeholder="Repeat" autoComplete="new-password" disabled={loading} className={inputClass} aria-label="Repeat password" />
        </div>
        {error && <p role="alert" className="mt-5 font-sans text-[12px] text-white/60">{error}</p>}
        <button type="submit" disabled={loading || !password || !repeat || (needsCurrent && !current)} className="mt-10 w-full btn-primary">
          {loading ? '…' : 'Save'}
        </button>
        <Link href={next} className="mt-3 block py-3.5 text-center font-sans text-[12px] tracking-[0.25em] text-smoke uppercase transition-colors hover:text-spark">
          Later
        </Link>
      </form>
    </div>
  )
}
