import { thumbnailUrl } from '@/lib/archive-loading'
import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { MementoCard } from '@/components/MementoCard'
import { getCurrentMember } from '@/lib/member'
import { archiveVisibilities, canOpenGalleryLink, safeGalleryUrl } from '@/lib/archive-access'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { readerGalleryMedia, readerMementoMedia } from '@/lib/archive-reader-media'
import type { Memento } from '@/lib/types'

export const metadata: Metadata = { title: 'Memento — SOUS SOL' }

export default async function MementoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const member = await getCurrentMember()
  const role = member?.role ?? null
  const visibilities = archiveVisibilities(role)
  const supabase = supabaseAdmin

  const [{ data: memento }, { data: photos }] = await Promise.all([
    supabase
      .from('mementos')
      .select('*')
      .eq('id', id)
      .eq('is_visible', true)
      .in('visibility', visibilities)
      .single(),
    supabase
      .from('gallery_photos')
      .select('id, url, caption')
      .eq('memento_id', id)
      .order('sort_order', { ascending: true })
      .limit(4),
  ])

  if (!memento) notFound()

  const signedMemento = readerMementoMedia(memento as Memento)
  const signedPhotos = readerGalleryMedia(id, photos ?? [])

  const hasGallery = signedPhotos.length > 0
  const externalGalleryUrl = safeGalleryUrl(signedMemento.gallery_url)
  const canOpenExternal = canOpenGalleryLink(role)

  return (
    <main className="min-h-screen bg-ink px-6 pb-32 pt-32 sm:pt-40 sm:px-12 md:px-20 lg:px-32">
      <Link
        href="/archive"
        className="mb-16 inline-flex min-h-11 items-center font-sans text-[12px] tracking-[0.25em] text-smoke uppercase transition-colors hover:text-paper"
      >
        ← Archive
      </Link>

      {/* Memento Card — centered */}
      <div className="mb-16 flex justify-center">
        <MementoCard memento={signedMemento} />
      </div>

      {/* Body text */}
      {memento.body && (
        <div className="mx-auto mb-16 max-w-2xl">
          <p className="font-serif italic text-[clamp(1.1rem,2vw,1.4rem)] leading-relaxed text-paper/80">
            {memento.body}
          </p>
        </div>
      )}

      {/* External Picdrop gallery — URL only sent to Outer + Inner Circle */}
      {externalGalleryUrl && (
        <div className="mx-auto mb-12 max-w-2xl">
          {canOpenExternal ? (
            <a
              href={externalGalleryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary group gap-3"
            >
              <span>Open photo gallery</span>
              <span aria-hidden="true" className="inline-block transition-transform duration-300 group-hover:translate-x-1">→</span>
            </a>
          ) : (
            <Link
              href={`/enter?next=${encodeURIComponent(`/archive/${id}`)}`}
              className="inline-flex min-h-11 items-center gap-3 font-sans text-[12px] tracking-[0.25em] text-smoke uppercase transition-colors hover:text-paper"
            >
              <span>Full photo gallery · Outer Circle</span>
              <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      )}

      {/* Gallery preview + link */}
      {hasGallery && (
        <div className="mx-auto max-w-2xl">
          <div className="mb-4 grid grid-cols-4 gap-2">
            {signedPhotos.map((photo) => (
              <div key={photo.id} className="relative aspect-square overflow-hidden bg-white/5">
                <Image
                  src={thumbnailUrl(photo.url)}
                  unoptimized
                  alt={photo.caption ?? ''}
                  fill
                  className="object-cover opacity-80 transition-opacity hover:opacity-100"
                  sizes="(max-width: 640px) 25vw, 128px"
                />
              </div>
            ))}
          </div>
          <Link
            href={`/galerie/${id}`}
            className="group inline-flex items-center gap-3 font-sans text-[13px] tracking-[0.3em] text-ash uppercase transition-colors hover:text-spark"
          >
            <span>More photos</span>
            <span className="inline-block transition-transform duration-300 group-hover:translate-x-1.5">
              →
            </span>
          </Link>
        </div>
      )}
    </main>
  )
}
