'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useRef, useCallback, useEffect } from 'react'
import { safeAppRedirect } from '@/lib/safe-redirect'

export function CodeGateForm({ next, initialCode }: { next: string; initialCode?: string }) {
  const router = useRouter()
  const [code, setCode] = useState(initialCode ?? '')
  const [shaking, setShaking] = useState(false)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Password login for members who set one; remembered per device after the first use.
  const [mode, setMode] = useState<'code' | 'password'>('code')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  useEffect(() => {
    // A prefilled code (recovery mail link) always shows the code form.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the remembered mode
    if (!initialCode && localStorage.getItem('soussol-login') === 'password') setMode('password')
  }, [initialCode])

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
        triggerShake()
        inputRef.current?.focus()
      }
    } catch {
      setLoading(false)
      triggerShake()
    }
  }, [code, loading, next, router, triggerShake])

  const login = useCallback(async () => {
    if (!email.trim() || !password || loading) return
    setLoading(true)
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      })
      if (res.ok) {
        localStorage.setItem('soussol-login', 'password')
        router.push(safeAppRedirect(next))
        return
      }
    } catch {
      // fall through to the shake
    }
    setPassword('')
    setLoading(false)
    triggerShake()
  }, [email, password, loading, next, router, triggerShake])

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-ink">
      <Link href="/shop" className="absolute top-6 right-6 font-sans text-[10px] tracking-[0.25em] text-mist uppercase transition-colors hover:text-paper sm:right-12">Shop</Link>
      {mode === 'password' ? (
        <form
          onSubmit={(e) => { e.preventDefault(); login() }}
          className="flex w-full max-w-xs flex-col items-center gap-6 px-6"
          style={shaking ? { animation: 'shake 0.45s ease-in-out' } : undefined}
        >
          <input
            id="login-email"
            name="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="username"
            autoFocus
            disabled={loading}
            className="w-full border-b border-white/15 bg-transparent pb-2 text-center font-sans text-sm font-light text-spark placeholder-white/25 outline-none transition-colors focus:border-white/35 disabled:opacity-40"
            aria-label="Email"
          />
          <div className="flex w-full items-center gap-3">
            <input
              id="login-password"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              autoComplete="current-password"
              disabled={loading}
              className="w-full border-b border-white/15 bg-transparent pb-2 text-center font-sans text-sm font-light text-spark placeholder-white/25 outline-none transition-colors focus:border-white/35 disabled:opacity-40"
              aria-label="Password"
            />
            <button
              type="submit"
              disabled={loading || !email.trim() || !password}
              className="font-sans text-base text-white/25 transition-all duration-300 hover:text-white/70 disabled:opacity-0"
              aria-label="Log in"
            >
              →
            </button>
          </div>
        </form>
      ) : (
      <div
        className="relative transition-transform"
        style={shaking ? { animation: 'shake 0.45s ease-in-out' } : undefined}
      >
        <input
          ref={inputRef}
          id="access-code"
          name="accessCode"
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="——"
          autoComplete="off"
          autoCapitalize="none"
          autoFocus
          spellCheck={false}
          disabled={loading}
          className="w-44 border-b border-white/15 bg-transparent pb-2 text-center font-serif italic text-2xl tracking-widest text-spark placeholder-white/25 outline-none transition-all duration-500 focus:border-white/35 disabled:opacity-40 sm:w-56 sm:text-3xl"
          aria-label="Enter access code or token"
        />
        <button
          onClick={submit}
          disabled={loading || !code.trim()}
          className="absolute left-full top-1/2 ml-5 -translate-y-1/2 font-sans text-base text-white/25 transition-all duration-300 hover:text-white/70 disabled:opacity-0"
          aria-label="Confirm"
        >
          →
        </button>
      </div>
      )}

      <button
        type="button"
        onClick={() => setMode(mode === 'code' ? 'password' : 'code')}
        className="mt-10 font-sans text-[10px] tracking-[0.25em] text-white/30 uppercase transition-colors hover:text-white/60"
      >
        {mode === 'code' ? 'Log in with password' : 'Log in with code'}
      </button>

      {/* Zugang verloren — erst auf Klick, damit die Seite karg bleibt */}
      <div className="mt-8 flex min-h-[3.5rem] w-full max-w-xs flex-col items-center px-6">
        {recoverSent ? (
          <p className="text-center font-sans text-[11px] font-light leading-relaxed text-mist">
            If this address has access, the link will arrive in your inbox shortly.
          </p>
        ) : recoverOpen ? (
          <div className="relative w-full">
            <input
              id="recovery-email"
              name="email"
              type="email"
              value={recoverEmail}
              onChange={(e) => setRecoverEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && recover()}
              placeholder="you@example.com"
              autoComplete="email"
              autoFocus
              disabled={recoverLoading}
              className="w-full border-b border-white/15 bg-transparent pb-1.5 text-center font-sans text-xs font-light text-ash placeholder-white/20 outline-none transition-colors focus:border-white/35 disabled:opacity-40"
              aria-label="Email address for the access link"
            />
            <button
              onClick={recover}
              disabled={recoverLoading || !recoverEmail.trim()}
              className="absolute left-full top-1/2 ml-3 -translate-y-1/2 font-sans text-sm text-white/25 transition-colors hover:text-white/70 disabled:opacity-0"
              aria-label="Send access link"
            >
              →
            </button>
          </div>
        ) : (
          <button
            onClick={() => setRecoverOpen(true)}
            className="font-sans text-[10px] tracking-[0.25em] text-white/15 uppercase transition-colors hover:text-white/35"
          >
            Forgot password / access?
          </button>
        )}
      </div>

      {/* Back link — barely there */}
      <Link
        href="/"
        className="absolute bottom-10 left-1/2 -translate-x-1/2 font-sans text-[10px] tracking-[0.3em] text-white/15 uppercase transition-colors hover:text-white/30"
      >
        ← Back
      </Link>
    </main>
  )
}
