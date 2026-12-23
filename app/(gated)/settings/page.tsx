import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BackButton } from '@/components/BackButton'
import { DeleteAccount } from '@/components/DeleteAccount'
import { LeaveButton } from '@/components/LeaveButton'
import { formatVienna } from '@/lib/date-time'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const metadata: Metadata = { title: 'Settings — SOUS SOL', robots: { index: false, follow: false } }

const ROLE_LABEL = { inner: 'Inner Circle', outer: 'Outer Circle', surrounding: 'Surrounding' } as const
const label = 'font-sans text-[12px] tracking-[0.2em] text-smoke uppercase'

export default async function SettingsPage() {
  const member = await getCurrentMember()
  if (!hasArchiveAccess(member)) redirect('/enter')
  const { data } = await supabaseAdmin.from('members').select('created_at, password_hash').eq('id', member!.id).single()

  const rows = [
    { name: 'Name', value: member!.name },
    { name: 'Email', value: member!.email },
    { name: 'Membership', value: ROLE_LABEL[member!.role as keyof typeof ROLE_LABEL] ?? member!.role },
    ...(data?.created_at ? [{ name: 'Member since', value: formatVienna(data.created_at, 'd MMMM yyyy') }] : []),
  ]

  return (
    <div className="mx-auto w-full max-w-2xl px-6 pt-32 sm:pt-40 pb-24 sm:px-12">
      <BackButton fallback="/archive" className="mb-8" />
      <h1 className="mb-12 font-serif italic text-4xl text-paper sm:text-5xl">Settings.</h1>

      <section className="mb-12">
        <h2 className={`${label} mb-4`}>Account</h2>
        <dl className="divide-y divide-white/10 border-y border-white/10">
          {rows.map((row) => (
            <div key={row.name} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4">
              <dt className="font-sans text-[13px] text-smoke">{row.name}</dt>
              <dd className="font-sans text-base text-ash break-all">{row.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 font-sans text-[13px] leading-relaxed text-smoke">Name or email wrong? Tell Tim, he can change it.</p>
      </section>

      <section className="mb-12">
        <h2 className={`${label} mb-4`}>Password</h2>
        <p className="mb-5 font-sans text-sm leading-relaxed text-ash">
          {data?.password_hash ? 'Changing it logs out all your other devices.' : 'You have not set a password yet.'}
        </p>
        <Link href="/passwort?next=%2Fsettings" className="btn-secondary">
          {data?.password_hash ? 'Change password' : 'Set password'}
        </Link>
      </section>

      <section>
        <h2 className={`${label} mb-4`}>This device</h2>
        <p className="mb-5 font-sans text-sm leading-relaxed text-ash">You stay signed in here for a year unless you log out.</p>
        <LeaveButton />
      </section>

      <section className="mt-12">
        <h2 className={`${label} mb-4`}>Delete account</h2>
        <p className="mb-5 font-sans text-sm leading-relaxed text-ash">
          Removes your profile, your application and your event sign-ups. Paid orders are kept as long as the law requires.
        </p>
        <DeleteAccount hasPassword={!!data?.password_hash} />
      </section>
    </div>
  )
}
