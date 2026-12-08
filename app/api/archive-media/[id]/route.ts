import { NextRequest } from 'next/server'
import { z } from 'zod'
import { getCurrentMember } from '@/lib/member'
import { archiveVisibilities } from '@/lib/archive-access'
import { archiveObjectPath } from '@/lib/archive-media'
import { displayPath } from '@/lib/display-image'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const photoId = request.nextUrl.searchParams.get('photo')
  const denied = () => new Response(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } })
  if (!z.guid().safeParse(id).success || (photoId !== null && !z.guid().safeParse(photoId).success)) return denied()
  const member = await getCurrentMember()
  const { data: entry, error } = await supabaseAdmin.from('mementos')
    .select('image_url').eq('id', id).eq('is_visible', true)
    .in('visibility', archiveVisibilities(member?.role ?? null)).maybeSingle()
  if (error) return new Response(null, { status: 503, headers: { 'Cache-Control': 'private, no-store' } })
  if (!entry) return denied()
  let ref = entry.image_url
  if (photoId) {
    const { data: photo, error: photoError } = await supabaseAdmin.from('gallery_photos')
      .select('url').eq('id', photoId).eq('memento_id', id).maybeSingle()
    if (photoError) return new Response(null, { status: 503, headers: { 'Cache-Control': 'private, no-store' } })
    if (!photo) return denied()
    ref = photo.url
  }
  const path = archiveObjectPath(ref)
  if (!path) return denied()
  const bucket = supabaseAdmin.storage.from('mementos')
  // Small web copy by default; ?original for downloads, and as fallback for objects without a copy yet.
  let data = request.nextUrl.searchParams.has('original') ? null : (await bucket.download(displayPath(path))).data
  if (!data) data = (await bucket.download(path)).data
  if (!data) return denied()
  return new Response(data, { headers: {
    'Content-Type': data.type || 'application/octet-stream',
    // Browser-only cache. private keeps shared caches out;
    // a revoked member keeps already-loaded images for at most an hour.
    'Cache-Control': 'private, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  } })
}
