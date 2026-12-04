import 'server-only'
import { archiveObjectPath } from '@/lib/archive-media'

// Do not expose reusable storage URLs to readers. The media route checks access on every request.
export function readerMementoMedia<T extends { id: string; image_url: string | null }>(entry: T): T {
  return { ...entry, image_url: entry.image_url && archiveObjectPath(entry.image_url) ? `/api/archive-media/${entry.id}` : entry.image_url }
}

export function readerGalleryMedia<T extends { id: string; url: string }>(mementoId: string, photos: T[]): T[] {
  return photos.map((photo) => ({ ...photo, url: archiveObjectPath(photo.url) ? `/api/archive-media/${mementoId}?photo=${photo.id}` : photo.url }))
}
