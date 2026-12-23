import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getAdminClient } from '@/lib/admin'
import { MementoForm } from '@/components/admin/MementoForm'

export const metadata: Metadata = { title: 'New memento — SOUS SOL Admin' }

export default async function NewMementoPage() {
  const supabase = await getAdminClient()
  if (!supabase) redirect('/admin/login')
  const { data: events } = await supabase
    .from('events')
    .select('id, title')
    .order('starts_at', { ascending: false })

  return (
    <div className="max-w-3xl">
      <div className="mb-10 flex items-center gap-4">
        <Link
          href="/admin/archive"
          className="inline-flex min-h-11 items-center font-sans text-[12px] tracking-[0.2em] text-mist uppercase transition-colors hover:text-ash"
        >
          ← Archive
        </Link>
        <h1 className="font-serif italic text-3xl text-paper">New memento</h1>
      </div>
      <MementoForm events={events ?? []} />
    </div>
  )
}
