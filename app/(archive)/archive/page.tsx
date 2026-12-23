import type { Metadata } from 'next'
import Link from 'next/link'
import { headers } from 'next/headers'
import { ArchiveCanvas } from '@/components/ArchiveCanvas'
import { BackButton } from '@/components/BackButton'
import { MementoCard } from '@/components/MementoCard'
import { getCurrentMember } from '@/lib/member'
import { archiveVisibilities, canOpenGalleryLink, safeGalleryUrl } from '@/lib/archive-access'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { readerMementoMedia } from '@/lib/archive-reader-media'
import type { Memento } from '@/lib/types'

export const metadata: Metadata = { title: 'Archive — SOUS SOL' }

function isMobileUA(ua: string) {
  return /iPhone|Android|Mobile|BlackBerry|IEMobile/i.test(ua)
}

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>
}) {
  const { view } = await searchParams
  const headersList = await headers()
  const ua = headersList.get('user-agent') ?? ''
  // Mobile devices default to grid; explicit ?view=canvas overrides
  const isGrid = view === 'grid' || (isMobileUA(ua) && view !== 'canvas')

  const member = await getCurrentMember()
  const role = member?.role ?? null
  const visibilities = archiveVisibilities(role)
  const supabase = supabaseAdmin

  const [{ data }, { data: connData }, { data: picdropRow }] = await Promise.all([
    supabase
      .from('mementos')
      .select('id, kind, image_url, caption, body, date_label, event_id, x, y, rotation, scale, z_index, is_visible, visibility')
      .eq('is_visible', true)
      .in('visibility', visibilities)
      .order('z_index', { ascending: true }),
    supabase
      .from('memento_connections')
      .select('id, from_memento_id, to_memento_id'),
    supabase
      .from('settings')
      .select('value')
      .eq('key', 'archive_picdrop_url')
      .maybeSingle(),
  ])

  const mementos = ((data ?? []) as Memento[]).map(readerMementoMedia)
  const visibleIds = new Set(mementos.map((memento) => memento.id))
  const connections = (connData ?? []).filter((connection) => visibleIds.has(connection.from_memento_id) && visibleIds.has(connection.to_memento_id))
  const picdropUrl = safeGalleryUrl(typeof picdropRow?.value === 'string' ? picdropRow.value : null)
  const canOpenPicdrop = canOpenGalleryLink(role)

  const picdropAction = picdropUrl ? (
    canOpenPicdrop ? (
      <a
        href={picdropUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-2 font-sans text-[12px] tracking-[0.25em] text-paper uppercase transition-colors hover:text-spark"
      >
        <span>Photo gallery</span>
        <span aria-hidden="true">→</span>
      </a>
    ) : (
      <Link
        href="/enter?next=%2Farchive"
        className="inline-flex min-h-11 items-center gap-2 font-sans text-[12px] tracking-[0.25em] text-smoke uppercase transition-colors hover:text-paper"
      >
        <span>Photo gallery · Outer Circle</span>
        <span aria-hidden="true">→</span>
      </Link>
    )
  ) : null

  if (isGrid) {
    return (
      <div className="px-6 pb-24 pt-28 sm:pt-36 sm:px-12 md:px-20 lg:px-32">
        <BackButton fallback="/" className="mb-4" />
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <p className="font-sans text-[12px] tracking-[0.3em] text-mist uppercase">
            {mementos.length} Mementos
          </p>
          <div className="flex items-center gap-6">
            {picdropAction}
            <Link
              href="/archive?view=canvas"
              className="inline-flex min-h-11 items-center font-sans text-[12px] tracking-[0.25em] text-mist uppercase transition-colors hover:text-ash"
            >
              Canvas →
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-6 sm:grid-cols-3 md:grid-cols-4">
          {mementos.map((m) => (
            <Link
              key={m.id}
              href={`/archive/${m.id}`}
              className="flex justify-center transition-opacity hover:opacity-80 overflow-hidden"
            >
              <div className="[zoom:0.72] sm:[zoom:1] origin-top-left">
                <MementoCard memento={m} />
              </div>
            </Link>
          ))}
        </div>
      </div>
    )
  }

  // Canvas view
  return (
    <>
      <div className="fixed left-6 z-40 flex items-center gap-6 sm:left-12" style={{ top: 60 }}>
        <BackButton fallback="/" />
        {picdropAction}
      </div>
      {mementos.length === 0 ? (
        <div className="flex h-screen items-center justify-center">
          <p className="font-serif italic text-2xl text-mist">Soon.</p>
        </div>
      ) : (
        <ArchiveCanvas mementos={mementos} connections={connections} />
      )}
    </>
  )
}
