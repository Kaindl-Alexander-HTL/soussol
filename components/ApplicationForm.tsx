'use client'

import { useState } from 'react'
import { errorMessage } from '@/lib/form-error'

type State = 'idle' | 'loading' | 'success' | 'error'

export function ApplicationForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [state, setState] = useState<State>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (state === 'loading') return
    setState('loading')
    setErrorMsg('')

    const res = await fetch('/api/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: name.trim(),
        email: email.trim(),
        message: message.trim() || undefined,
      }),
    }).catch(() => null)

    if (!res?.ok) {
      const json = await res?.json().catch(() => ({}))
      setErrorMsg(errorMessage(json?.error, 'Something went wrong. Check your connection and try again.'))
      setState('error')
      return
    }

    setState('success')
  }

  if (state === 'success') {
    return (
      <div className="border-t border-white/8 pt-12">
        <p className="opsz-body font-serif italic text-2xl text-paper">Thank you.</p>
        <p className="mt-3 font-sans text-sm font-light text-mist">
          We received your application. You’ll hear from us.
        </p>
      </div>
    )
  }

  return (
    <div className="border-t border-white/8 pt-12">
      <p className="mb-8 font-sans text-[12px] tracking-[0.3em] text-mist uppercase">Apply</p>
      <form onSubmit={submit} className="flex max-w-sm flex-col gap-7">
        <div className="flex flex-col gap-2">
          <label htmlFor="application-name" className="font-sans text-[12px] tracking-[0.25em] text-mist uppercase">Name *</label>
          <input
            id="application-name"
            name="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={state === 'loading'}
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="application-email" className="font-sans text-[12px] tracking-[0.25em] text-mist uppercase">Email *</label>
          <input
            id="application-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={state === 'loading'}
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="application-message" className="font-sans text-[12px] tracking-[0.25em] text-mist uppercase">
            Tell us about yourself
          </label>
          <textarea
            id="application-message"
            name="message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={5}
            disabled={state === 'loading'}
            className={`${inputClass} resize-y`}
            placeholder="How did you find SOUS SOL?"
          />
        </div>

        {errorMsg && <p role="alert" className="font-sans text-[13px] text-white/60">{errorMsg}</p>}

        <button
          type="submit"
          disabled={state === 'loading' || !name.trim() || !email.trim()}
          className="text-left btn-primary"
        >
          {state === 'loading' ? '...' : 'Submit →'}
        </button>
      </form>
    </div>
  )
}

const inputClass =
  'border-b border-white/30 bg-transparent py-2 font-sans text-sm font-light text-spark outline-none transition-colors focus:border-white/35 placeholder-white/45 w-full'
