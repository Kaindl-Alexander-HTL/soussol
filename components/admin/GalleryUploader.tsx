'use client'

import { useState, useRef } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { IMAGE_ACCEPT, uploadImage } from '@/lib/upload-image'

type GalleryPhoto = {
  id: string
  url: string
  caption: string | null
  sort_order: number
}

export function GalleryUploader({
  mementoId,
  initialPhotos,
}: {
  mementoId: string
  initialPhotos: GalleryPhoto[]
}) {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [photos, setPhotos] = useState<GalleryPhoto[]>(initialPhotos)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setUploading(true)
    setUploadError('')

    for (const file of Array.from(files)) {
      const uploaded = await uploadImage(file)
      if ('error' in uploaded) {
        setUploadError(`${file.name}: ${uploaded.error}`)
        continue
      }
      const { url } = uploaded

      const saveRes = await fetch('/api/admin/gallery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memento_id: mementoId, url, sort_order: photos.length }),
      })
      if (saveRes.ok) {
        const photo = await saveRes.json()
        setPhotos((p) => [...p, photo])
      }
    }

    setUploading(false)
    router.refresh()
  }

  async function deletePhoto(id: string) {
    if (!confirm('Delete this photo?')) return
    await fetch('/api/admin/gallery', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    setPhotos((p) => p.filter((ph) => ph.id !== id))
    router.refresh()
  }

  return (
    <div className="mt-12">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-sans text-[12px] tracking-[0.3em] text-mist uppercase">
          Gallery ({photos.length} photos)
        </h2>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="min-h-11 font-sans text-[12px] tracking-[0.25em] text-ash uppercase transition-colors hover:text-spark disabled:opacity-30"
        >
          {uploading ? 'Uploading...' : '+ Add photos'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept={IMAGE_ACCEPT}
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {uploadError && (
        <p role="alert" className="mb-4 font-sans text-[13px] text-white/60">{uploadError}</p>
      )}

      {photos.length === 0 ? (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="flex w-full items-center justify-center border border-dashed border-white/10 py-12 transition-colors hover:border-white/25"
        >
          <span className="font-sans text-[12px] tracking-[0.25em] text-mist uppercase">
            Click to upload photos
          </span>
        </button>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {photos.map((photo) => (
            <div key={photo.id} className="relative aspect-square overflow-hidden bg-white/5">
              <Image
                src={photo.url}
                unoptimized
                alt={photo.caption ?? ''}
                fill
                className="object-cover"
                sizes="(max-width: 640px) 33vw, 25vw"
              />
              <button
                type="button"
                onClick={() => deletePhoto(photo.id)}
                aria-label="Delete photo"
                className="absolute top-0 right-0 flex h-11 w-11 items-center justify-center bg-ink/80 font-sans text-base text-ash transition-colors hover:text-spark"
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            aria-label="Add photos"
            className="flex aspect-square items-center justify-center border border-dashed border-white/10 transition-colors hover:border-white/25"
          >
            <span className="font-sans text-[18px] text-mist">+</span>
          </button>
        </div>
      )}
    </div>
  )
}
