import { getAdminClient } from '@/lib/admin'
import { archiveVisibilities } from '@/lib/archive-access'
import { PREVIEW_LIMIT, thumbnailUrl } from '@/lib/archive-loading'
import { archiveObjectPath, signMementoPreviews } from '@/lib/archive-media'
import { getCurrentMember } from '@/lib/member'
import { supabaseAdmin } from '@/lib/supabase/admin'

const headers = { 'Cache-Control': 'private, no-store' }

export async function GET(request: Request) {
  if (new URL(request.url).searchParams.has('admin')) {
    const db = await getAdminClient()
    if (!db) return new Response(null, { status: 401, headers })
    const { data } = await db.from('mementos').select('image_url').order('created_at', { ascending: false }).limit(PREVIEW_LIMIT)
    const previews = await signMementoPreviews(data ?? [])
    return Response.json(previews.flatMap(row => row.image_url && archiveObjectPath(row.image_url) ? [row.image_url] : []), { headers })
  }

  const member = await getCurrentMember()
  const { data } = await supabaseAdmin.from('mementos').select('id, image_url')
    .eq('is_visible', true).in('visibility', archiveVisibilities(member?.role ?? null))
    .not('image_url', 'is', null).order('z_index').limit(PREVIEW_LIMIT)
  // Reader URLs go through the same permission checks as a normal archive visit.
  return Response.json((data ?? []).flatMap(row => archiveObjectPath(row.image_url)
    ? [thumbnailUrl(`/api/archive-media/${row.id}`)] : []), { headers })
}
