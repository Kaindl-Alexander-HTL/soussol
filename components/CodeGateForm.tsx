'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useRef, useCallback } from 'react'
import { BackButton } from '@/components/BackButton'
import { safeAppRedirect } from '@/lib/safe-redirect'

export function CodeGateForm({ next, initialCode }: { next: string; initialCode?: string }) {
  const router = useRouter()
  const [code, setCode] = useState(initialCode ?? '')
  const [shaking, setShaking] = useState(false)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Password login for members who set one; remembered per device after the first use.
  // Email + password first; a prefilled code (recovery mail link) opens the code form.
  const [mode, setMode] = useState<'code' | 'password'>(initialCode ? 'code' : 'password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  // "Zugang verloren": Adresse eintragen, bestehenden Link nochmal zuschicken.
  const [recoverOpen, setRecoverOpen] = useState(false)
  const [recoverEmail, setRecoverEmail] = useState('')
  const [recoverSent, setRecoverSent] = useState(false)
  const [recoverLoading, setRecoverLoading] = useState(false)

  const recover = useCallback(async () => {
    if (!recoverEmail.trim() || recoverLoading) return
    setRecoverLoading(true)
    await fetch('/api/recover-access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: recoverEmail.trim() }),
    }).catch(() => {})
    setRecoverSent(true)
    setRecoverLoading(false)
  }, [recoverEmail, recoverLoading])

  const triggerShake = useCallback(() => {
    setShaking(true)
    setTimeout(() => setShaking(false), 500)
  }, [])

  const submit = useCallback(async () => {
    if (!code.trim() || loading) return
    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: code.trim() }),
      })

      if (res.ok) {
        const json = await res.json().catch(() => ({}))
        const destination = safeAppRedirect(next)
        router.push(json.setPassword ? `/passwort?next=${encodeURIComponent(destination)}` : destination)
      } else {
        setCode('')
        setLoading(false)
        setError('That code didn’t work.')
        triggerShake()
        inputRef.current?.focus()
      }
    } catch {
      setLoading(false)
      setError('No connection. Please try again.')
      triggerShake()
    }
  }, [code, loading, next, router, triggerShake])

  const login = useCallback(async () => {
    if (!email.trim() || !password || loading) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      })
      if (res.ok) {
        router.push(safeAppRedirect(next))
        return
      }
    } catch {
      setLoading(false)
      setError('No connection. Please try again.')
      triggerShake()
      return
    }
    setPassword('')
    setLoading(false)
    setError('Wrong email or password. No password yet? Log in once with your access code.')
    triggerShake()
  }, [email, password, loading, next, router, triggerShake])

  const labelClass = 'font-sans text-[12px] tracking-[0.25em] text-mist uppercase'
  const fieldClass = 'border-b border-white/30 bg-transparent py-2 font-sans text-sm font-light text-spark outline-none transition-colors focus:border-white/35 disabled:opacity-40'
  const linkClass = 'inline-flex min-h-11 items-center font-sans text-[12px] tracking-[0.25em] text-mist uppercase transition-colors hover:text-ash'

  return (
    <main className="flex min-h-screen items-center justify-center bg-ink px-6">
      <div className="w-full max-w-sm">
        <BackButton fallback="/" className="mb-6" />
        <h1 className="mb-12 font-serif text-[13px] tracking-[0.4em] text-mist uppercase">
          <Link href="/" className="-my-3.5 inline-block py-3.5 transition-colors hover:text-ash">SOUS SOL</Link> — Members
        </h1>

        <form
          onSubmit={(e) => { e.preventDefault(); if (mode === 'password') login(); else submit() }}
          className="flex flex-col gap-6"
          style={shaking ? { animation: 'shake 0.45s ease-in-out' } : undefined}
        >
          {mode === 'password' ? (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-email" className={labelClass}>Email</label>
                <input id="login-email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" autoFocus disabled={loading} className={fieldClass} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="login-password" className={labelClass}>Password</label>
                <input id="login-password" name="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" disabled={loading} className={fieldClass} />
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="access-code" className={labelClass}>Access code</label>
              <input
                ref={inputRef}
                id="access-code"
                name="accessCode"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                autoFocus
                spellCheck={false}
                disabled={loading}
                className={fieldClass}
              />
              <p className="font-sans text-[13px] text-smoke">The code from your invitation email.</p>
            </div>
          )}

          {error && <p role="alert" className="font-sans text-[13px] text-white/60">{error}</p>}

          <button
            type="submit"
            disabled={loading || (mode === 'password' ? !email.trim() || !password : !code.trim())}
            className="mt-2 self-start btn-primary"
          >
            {loading ? '...' : mode === 'password' ? 'Log in →' : 'Continue →'}
          </button>
        </form>

        <div className="mt-6 flex flex-col items-start border-t border-white/[0.06] pt-5">
          <button type="button" onClick={() => { setMode(mode === 'code' ? 'password' : 'code'); setError('') }} className={linkClass}>
            {mode === 'code' ? 'Log in with email + password' : 'Log in with access code'}
          </button>

          {recoverSent ? (
            <p className="mt-2 font-sans text-[13px] leading-relaxed text-smoke">
              If this address has access, the link will arrive in your inbox shortly.
            </p>
          ) : recoverOpen ? (
            <form onSubmit={(e) => { e.preventDefault(); recover() }} className="mt-2 flex w-full items-end gap-3">
              <div className="flex flex-1 flex-col gap-1.5">
                <label htmlFor="recovery-email" className={labelClass}>Email for a new access link</label>
                <input id="recovery-email" name="email" type="email" value={recoverEmail} onChange={(e) => setRecoverEmail(e.target.value)} autoComplete="email" autoFocus disabled={recoverLoading} className={fieldClass} />
              </div>
              <button type="submit" disabled={recoverLoading || !recoverEmail.trim()} className="btn-secondary">Send</button>
            </form>
          ) : (
            <button type="button" onClick={() => setRecoverOpen(true)} className={linkClass}>Forgot password / access?</button>
          )}
        </div>
      </div>
    </main>
  )
}
