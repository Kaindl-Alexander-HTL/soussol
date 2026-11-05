'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { errorMessage } from '@/lib/form-error'

const MIN_LENGTH = 10 // mirrors PASSWORD_MIN_LENGTH in lib/password.ts (not imported: it pulls in node crypto)

export function SetPasswordForm({ email, hasPassword, needsCurrent }: { email: string; hasPassword: boolean; needsCurrent: boolean }) {
  const router = useRouter()
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (password.length < MIN_LENGTH) return setError(`Mindestens ${MIN_LENGTH} Zeichen.`)
    if (password !== repeat) return setError('Die Passwörter stimmen nicht überein.')
    setLoading(true)
    setError('')
    const response = await fetch('/api/member/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(needsCurrent ? { password, current_password: current } : { password }),
    })
    const json = await response.json().catch(() => ({}))
    if (!response.ok) {
      setError(errorMessage(json.error, 'Passwort konnte nicht gespeichert werden.'))
      setLoading(false)
      return
    }
    localStorage.setItem('soussol-login', 'password')
    router.push('/archive')
    router.refresh()
  }

  const inputClass = 'w-full border-b border-white/15 bg-transparent pb-2 font-sans text-sm text-spark placeholder-white/25 outline-none transition-colors focus:border-white/35 disabled:opacity-40'

  return (
    <div className="flex min-h-screen items-center justify-center px-6 pt-20 pb-28">
      <form onSubmit={submit} className="w-full max-w-xs">
        <h1 className="font-serif italic text-3xl text-paper">{hasPassword ? 'Neues Passwort.' : 'Passwort festlegen.'}</h1>
        <p className="mt-3 font-sans text-[12px] leading-relaxed text-smoke">
          {hasPassword
            ? 'Alle anderen Geräte werden dabei abgemeldet. Altes Passwort vergessen? Abmelden und auf der Login-Seite „Passwort vergessen“ wählen.'
            : 'Ab dann kommst du mit deiner E-Mail und diesem Passwort rein. Der Code aus der Mail funktioniert danach nicht mehr.'}
        </p>
        {/* Hidden username field so password managers save the right account */}
        <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
        <div className="mt-10 flex flex-col gap-6">
          {needsCurrent && (
            <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Aktuelles Passwort" autoComplete="current-password" autoFocus disabled={loading} className={inputClass} aria-label="Aktuelles Passwort" />
          )}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`Passwort (min. ${MIN_LENGTH} Zeichen)`} autoComplete="new-password" autoFocus={!needsCurrent} disabled={loading} className={inputClass} aria-label="Neues Passwort" />
          <input type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} placeholder="Wiederholen" autoComplete="new-password" disabled={loading} className={inputClass} aria-label="Passwort wiederholen" />
        </div>
        {error && <p role="alert" className="mt-5 font-sans text-[12px] text-white/60">{error}</p>}
        <button type="submit" disabled={loading || !password || !repeat || (needsCurrent && !current)} className="mt-10 w-full bg-paper py-3.5 font-sans text-[11px] tracking-[0.25em] text-ink uppercase disabled:opacity-40">
          {loading ? '…' : 'Speichern'}
        </button>
        <Link href="/archive" className="mt-6 block text-center font-sans text-[10px] tracking-[0.25em] text-white/25 uppercase transition-colors hover:text-white/50">
          Später
        </Link>
      </form>
    </div>
  )
}
