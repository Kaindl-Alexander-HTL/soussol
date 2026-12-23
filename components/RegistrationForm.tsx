'use client'

import { errorMessage } from '@/lib/form-error'
import { useState } from 'react'

type State = 'idle' | 'loading' | 'success' | 'waitlist' | 'error'

type Props = {
  eventId: string
  // Set when a member is signed in: they sign up with one click.
  member?: { name: string } | null
  // Set when that member is already on the list for this event.
  registered?: 'success' | 'waitlist' | null
}

export function RegistrationForm({ eventId, member = null, registered = null }: Props) {
  const [name, setName] = useState('')
  const [instagram, setInstagram] = useState('')
  const [strava, setStrava] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [notes, setNotes] = useState('')
  const [state, setState] = useState<State>(registered ?? 'idle')
  const [errorMsg, setErrorMsg] = useState('')

  const hasContact = instagram.trim() || strava.trim() || phone.trim() || email.trim()

  async function send(payload: Record<string, unknown>) {
    if (state === 'loading') return
    setState('loading')
    setErrorMsg('')

    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event_id: eventId, ...payload }),
    }).catch(() => null)

    const json = await res?.json().catch(() => ({}))

    if (!res?.ok) {
      setErrorMsg(errorMessage(json?.error, 'Something went wrong. Check your connection and try again.'))
      setState('error')
      return
    }

    setState(json.is_waitlist ? 'waitlist' : 'success')
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    send({
      guest_name: name.trim(),
      instagram_handle: instagram.trim() || undefined,
      strava_handle: strava.trim() || undefined,
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      notes: notes.trim() || undefined,
    })
  }

  if (state === 'success') {
    return (
      <div className="border-t border-white/8 pt-12">
        <p className="opsz-body font-serif italic text-2xl text-paper">You’re in.</p>
        <p className="mt-3 font-sans text-sm font-light text-mist">
          See you there.
        </p>
      </div>
    )
  }

  if (state === 'waitlist') {
    return (
      <div className="border-t border-white/8 pt-12">
        <p className="opsz-body font-serif italic text-2xl text-paper">Waitlist.</p>
        <p className="mt-3 font-sans text-sm font-light text-mist">
          You’re on the waitlist. We’ll be in touch if a spot opens up.
        </p>
      </div>
    )
  }

  if (member) {
    return (
      <div className="border-t border-white/8 pt-12">
        <p className="mb-7 font-sans text-sm font-light text-mist">
          Signed in as <span className="text-paper">{member.name}</span>
        </p>
        {state === 'error' && (
          <p role="alert" className="mb-5 font-sans text-[13px] text-white/60">{errorMsg}</p>
        )}
        <button
          type="button"
          onClick={() => send({ as_member: true })}
          disabled={state === 'loading'}
          className="btn-primary"
        >
          {state === 'loading' ? '...' : 'Sign up →'}
        </button>
      </div>
    )
  }

  return (
    <div className="border-t border-white/8 pt-12">
      <p className="mb-8 font-sans text-[12px] tracking-[0.3em] text-mist uppercase">
        Sign up
      </p>
      <form onSubmit={submit} className="flex max-w-sm flex-col gap-7">
        <div className="flex flex-col gap-2">
          <label htmlFor="registration-name" className="font-sans text-[12px] tracking-[0.25em] text-mist uppercase">
            Name *
          </label>
          <input
            id="registration-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={state === 'loading'}
            className={inputClass}
          />
        </div>

        {/* Kontakt — mindestens eines erforderlich */}
        <div role="group" aria-labelledby="registration-contact" className="flex flex-col gap-4">
          <span id="registration-contact" className="font-sans text-[12px] tracking-[0.25em] text-mist uppercase">
            Contact * <span className="normal-case tracking-normal text-mist">(at least one)</span>
          </span>

          <div className="flex flex-col gap-px">
            <label className="flex min-h-11 items-center gap-3 border-b border-white/30 py-2 focus-within:border-paper">
              <span className="w-24 shrink-0 font-sans text-[11px] tracking-[0.2em] text-mist uppercase">Instagram</span>
              <input
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="@handle"
                disabled={state === 'loading'}
                className={inlineInputClass}
              />
            </label>
            <label className="flex min-h-11 items-center gap-3 border-b border-white/30 py-2 focus-within:border-paper">
              <span className="w-24 shrink-0 font-sans text-[11px] tracking-[0.2em] text-mist uppercase">Strava</span>
              <input
                type="text"
                value={strava}
                onChange={(e) => setStrava(e.target.value)}
                placeholder="Strava name"
                disabled={state === 'loading'}
                className={inlineInputClass}
              />
            </label>
            <label className="flex min-h-11 items-center gap-3 border-b border-white/30 py-2 focus-within:border-paper">
              <span className="w-24 shrink-0 font-sans text-[11px] tracking-[0.2em] text-mist uppercase">Phone</span>
              <input
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+43 ..."
                disabled={state === 'loading'}
                className={inlineInputClass}
              />
            </label>
            <label className="flex min-h-11 items-center gap-3 border-b border-white/30 py-2 focus-within:border-paper">
              <span className="w-24 shrink-0 font-sans text-[11px] tracking-[0.2em] text-mist uppercase">Email</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                disabled={state === 'loading'}
                className={inlineInputClass}
              />
            </label>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="registration-note" className="font-sans text-[12px] tracking-[0.25em] text-mist uppercase">
            Note
          </label>
          <textarea
            id="registration-note"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            disabled={state === 'loading'}
            className={`${inputClass} resize-none`}
          />
        </div>

        {state === 'error' && (
          <p role="alert" className="font-sans text-[13px] text-white/60">{errorMsg}</p>
        )}

        <button
          type="submit"
          disabled={state === 'loading' || !name.trim() || !hasContact}
          className="self-start btn-primary"
        >
          {state === 'loading' ? '...' : 'Sign up →'}
        </button>
      </form>
    </div>
  )
}

const inputClass =
  'border-b border-white/30 bg-transparent py-2 font-sans text-sm font-light text-spark outline-none transition-colors focus:border-white/35 placeholder-white/45 w-full disabled:opacity-40'

const inlineInputClass =
  'flex-1 bg-transparent font-sans text-sm font-light text-spark outline-none placeholder-white/45 disabled:opacity-40'
