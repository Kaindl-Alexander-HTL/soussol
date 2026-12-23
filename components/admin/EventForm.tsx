'use client'

import { errorMessage } from '@/lib/form-error'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { fromViennaDatetimeLocal, toViennaDatetimeLocal } from '@/lib/date-time'
import { DialogFooter, EditDialog } from './EditDialog'

type Sport = 'running' | 'cycling' | 'volleyball' | 'other'
type Status = 'upcoming' | 'past' | 'cancelled'
type Visibility = 'public' | 'outer'

export type EventFormValues = {
  id?: string
  title: string
  sport: Sport
  starts_at: string
  ends_at: string
  meeting_point: string
  description: string
  max_participants: string
  registration_enabled: boolean
  external_signup_url: string
  ticketing_enabled: boolean
  status: Status
  visibility: Visibility
}

const defaultValues: EventFormValues = {
  title: '',
  sport: 'running',
  starts_at: '',
  ends_at: '',
  meeting_point: '',
  description: '',
  max_participants: '',
  registration_enabled: true,
  external_signup_url: '',
  ticketing_enabled: false,
  status: 'upcoming',
  visibility: 'public',
}

const SPORTS: { value: Sport; label: string }[] = [
  { value: 'running', label: 'Running' },
  { value: 'cycling', label: 'Road cycling' },
  { value: 'volleyball', label: 'Volleyball' },
  { value: 'other', label: 'Other' },
]

const STATUSES: { value: Status; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
  { value: 'cancelled', label: 'Cancelled' },
]

// onClose: shown inside the Edit popup — saving or deleting closes it instead of leaving the page.
export function EventForm({ initial, onClose }: { initial?: Partial<EventFormValues> & { id?: string }; onClose?: () => void }) {
  const router = useRouter()
  const isEdit = !!initial?.id

  const [values, setValues] = useState<EventFormValues>({
    ...defaultValues,
    ...initial,
    starts_at: toViennaDatetimeLocal(initial?.starts_at ?? ''),
    ends_at: toViennaDatetimeLocal(initial?.ends_at ?? ''),
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [deleting, setDeleting] = useState(false)

  function set<K extends keyof EventFormValues>(key: K, value: EventFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }))
  }

  function done() {
    router.refresh()
    if (onClose) onClose()
    else router.push('/admin/events')
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (loading) return
    setLoading(true)
    setError('')

    let startsAt: string
    let endsAt: string | null
    try {
      startsAt = fromViennaDatetimeLocal(values.starts_at)
      endsAt = values.ends_at ? fromViennaDatetimeLocal(values.ends_at) : null
    } catch {
      setError('Enter a valid local date and time for Vienna.')
      setLoading(false)
      return
    }

    const payload = {
      ...(isEdit ? { id: initial!.id } : {}),
      title: values.title,
      sport: values.sport,
      starts_at: startsAt,
      ends_at: endsAt,
      meeting_point: values.meeting_point || null,
      description: values.description || null,
      max_participants: values.max_participants ? parseInt(values.max_participants) : null,
      registration_enabled: values.registration_enabled,
      external_signup_url: values.external_signup_url.trim() || null,
      ticketing_enabled: values.ticketing_enabled,
      status: values.status,
      visibility: values.visibility,
    }

    const res = await fetch('/api/admin/events', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      const json = await res.json().catch(() => ({}))
      setError(errorMessage(json.error, 'Could not save.'))
      setLoading(false)
      return
    }

    done()
  }

  async function deleteEvent() {
    if (!initial?.id || deleting) return
    if (!confirm('Delete this event?')) return
    setDeleting(true)
    await fetch('/api/admin/events', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: initial.id }),
    })
    done()
  }

  return (
    <form onSubmit={submit} className="flex max-w-3xl flex-col gap-8">
      {/* Title */}
      <Field label="Title *">
        <input
          type="text"
          value={values.title}
          onChange={(e) => set('title', e.target.value)}
          required
          className={inputClass}
        />
      </Field>

      {/* Sport */}
      <Field label="Sport" group>
        <div className="flex gap-2 flex-wrap">
          {SPORTS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={values.sport === value}
              onClick={() => set('sport', value)}
              className={`min-h-11 px-3 font-sans text-[12px] tracking-[0.2em] uppercase transition-colors ${
                values.sport === value
                  ? 'border border-white/40 text-spark'
                  : 'border border-white/10 text-mist hover:border-white/25 hover:text-ash'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Field>

      {/* Dates */}
      <div className="grid grid-cols-2 gap-6">
        <Field label="Start *">
          <input
            type="datetime-local"
            value={values.starts_at}
            onChange={(e) => set('starts_at', e.target.value)}
            required
            className={inputClass}
          />
        </Field>
        <Field label="End">
          <input
            type="datetime-local"
            value={values.ends_at}
            onChange={(e) => set('ends_at', e.target.value)}
            className={inputClass}
          />
        </Field>
      </div>

      {/* Meeting point */}
      <Field label="Meeting point">
        <input
          type="text"
          value={values.meeting_point}
          onChange={(e) => set('meeting_point', e.target.value)}
          className={inputClass}
          placeholder="e.g. Stadtplatz Linz"
        />
      </Field>

      {/* Description */}
      <Field label="Description">
        <textarea
          value={values.description}
          onChange={(e) => set('description', e.target.value)}
          rows={5}
          className={`${inputClass} resize-y`}
        />
      </Field>

      {/* Max participants */}
      <Field label="Max. participants">
        <input
          inputMode="numeric"
          value={values.max_participants}
          onChange={(e) => set('max_participants', e.target.value.replace(/[^\d]/g, ''))}
          className={inputClass}
          placeholder="empty = unlimited"
        />
      </Field>

      {/* External signup URL (z.B. Turnier über Partner) */}
      <Field label="External registration (URL)">
        <input
          type="url"
          value={values.external_signup_url}
          onChange={(e) => set('external_signup_url', e.target.value)}
          className={inputClass}
          placeholder="empty = internal registration; otherwise: https://…"
        />
      </Field>

      {/* Registration enabled */}
      <Field label="Ticket sales" group>
        <button
          type="button"
          onClick={() => set('ticketing_enabled', !values.ticketing_enabled)}
          className={`flex min-h-11 items-center gap-2 font-sans text-[13px] tracking-[0.15em] uppercase transition-colors ${
            values.ticketing_enabled ? 'text-spark' : 'text-mist'
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${values.ticketing_enabled ? 'bg-spark' : 'bg-white/15'}`} />
          {values.ticketing_enabled ? 'Active' : 'Inactive'}
        </button>
        {values.ticketing_enabled && (
          <p className="mt-2 font-sans text-[12px] leading-relaxed text-white/55">
            After saving, manage ticket types below. Ticket sales replace free registration.
          </p>
        )}
      </Field>

      {/* Registration enabled */}
      <Field label="Registration" group>
        <button
          type="button"
          onClick={() => set('registration_enabled', !values.registration_enabled)}
          className={`flex min-h-11 items-center gap-2 font-sans text-[13px] tracking-[0.15em] uppercase transition-colors ${
            values.registration_enabled ? 'text-spark' : 'text-mist'
          }`}
        >
          <span
            className={`h-4 w-7 rounded-full border transition-colors ${
              values.registration_enabled ? 'border-spark bg-spark/20' : 'border-white/20 bg-transparent'
            }`}
          />
          {values.registration_enabled ? 'Enabled' : 'Disabled'}
        </button>
      </Field>

      {/* Sichtbarkeit */}
      <Field label="Visibility" group>
        <button
          type="button"
          onClick={() => set('visibility', values.visibility === 'outer' ? 'public' : 'outer')}
          className={`flex min-h-11 items-center gap-2 font-sans text-[13px] tracking-[0.15em] uppercase transition-colors ${
            values.visibility === 'outer' ? 'text-spark' : 'text-mist'
          }`}
        >
          <span
            className={`h-4 w-7 rounded-full border transition-colors ${
              values.visibility === 'outer' ? 'border-spark bg-spark/20' : 'border-white/20 bg-transparent'
            }`}
          />
          {values.visibility === 'outer' ? 'Outer Circle only' : 'Public'}
        </button>
        <p className="mt-2 font-sans text-[12px] leading-relaxed text-smoke">
          {values.visibility === 'outer'
            ? 'Only signed-in members can see this event. Guests cannot access it from /upcoming or by direct URL.'
            : 'Everyone can see this event.'}
        </p>
      </Field>

      {/* Status — only in edit mode */}
      {isEdit && (
        <Field label="Status" group>
          <div className="flex gap-2 flex-wrap">
            {STATUSES.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={values.status === value}
              onClick={() => set('status', value)}
                className={`min-h-11 px-3 font-sans text-[12px] tracking-[0.2em] uppercase transition-colors ${
                  values.status === value
                    ? 'border border-white/40 text-spark'
                    : 'border border-white/10 text-mist hover:border-white/25 hover:text-ash'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </Field>
      )}

      {error && <p role="alert" className="font-sans text-[13px] text-white/60">{error}</p>}

      {onClose ? (
        <>
          <button type="button" onClick={deleteEvent} disabled={deleting} className="self-start font-sans text-[12px] tracking-[0.2em] text-white/50 uppercase hover:text-spark disabled:opacity-30">
            {deleting ? '...' : 'Delete event'}
          </button>
          <DialogFooter onCancel={onClose} disabled={loading} saveLabel={loading ? '...' : 'Save'} />
        </>
      ) : (
      <div className="flex items-center gap-6 border-t border-white/8 pt-6">
        <button
          type="submit"
          disabled={loading}
          className="btn-primary"
        >
          {loading ? '...' : isEdit ? 'Save →' : 'Create →'}
        </button>
        {isEdit && (
          <button
            type="button"
            onClick={deleteEvent}
            disabled={deleting}
            className="ml-auto font-sans text-[12px] tracking-[0.2em] text-smoke uppercase transition-colors hover:text-spark disabled:opacity-30"
          >
            {deleting ? '...' : 'Delete'}
          </button>
        )}
      </div>
      )}
    </form>
  )
}

// `group` for buttons: a <label> would pass every click on to the first one.
function Field({ label, group = false, children }: { label: string; group?: boolean; children: React.ReactNode }) {
  const Tag = group ? 'div' : 'label'
  return (
    <Tag className="flex flex-col gap-2" {...(group && { role: 'group', 'aria-label': label })}>
      <span className="font-sans text-[12px] tracking-[0.25em] text-mist uppercase">{label}</span>
      {children}
    </Tag>
  )
}

const inputClass =
  'border-b border-white/30 bg-transparent py-2 font-sans text-sm font-light text-spark outline-none transition-colors focus:border-white/35 placeholder-white/45 w-full'

type EditableEvent = Partial<EventFormValues> & { id: string; title: string; starts_at: string }

// Edit button for an event row: opens the whole event form in a popup.
export function EditEventButton({ event }: { event: EditableEvent }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center border border-white/20 px-4 font-sans text-[12px] tracking-[0.2em] text-ash uppercase transition-colors hover:border-paper hover:text-paper">
        Edit
      </button>
      <EditDialog open={open} title={event.title} onClose={() => setOpen(false)}>
        <EventForm initial={event} onClose={() => setOpen(false)} />
      </EditDialog>
    </>
  )
}
