import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { getAdminUser } from '@/lib/admin'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { createArchiveSignedUrl } from '@/lib/archive-media'
import { displayPath, thumbPath, toDisplayImage, toThumbImage } from '@/lib/display-image'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB

export async function POST(request: NextRequest) {
  const user = await getAdminUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const formData = await request.formData().catch(() => null)
  const file = formData?.get('file')

  if (!file || !(file instanceof Blob)) {
    return NextResponse.json({ error: 'No file found.' }, { status: 400 })
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json({ error: 'Only JPG, PNG, WebP, and GIF are allowed.' }, { status: 400 })
  }

  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json({ error: 'File too large (max. 10 MB).' }, { status: 400 })
  }

  const ext = file.type.split('/')[1].replace('jpeg', 'jpg')
  const filename = `${randomUUID()}.${ext}`

  const buffer = Buffer.from(await file.arrayBuffer())

  const { error } = await supabaseAdmin.storage
    .from('mementos')
    .upload(filename, buffer, { contentType: file.type, upsert: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Readers and the shop get the small copy; without it the upload is not usable.
  const display = await toDisplayImage(buffer).catch(() => null)
  const displayError = display
    ? (await supabaseAdmin.storage.from('mementos').upload(displayPath(filename), display, { contentType: 'image/webp', upsert: true })).error
    : true
  if (displayError) {
    await supabaseAdmin.storage.from('mementos').remove([filename])
    return NextResponse.json({ error: 'The image could not be processed.' }, { status: 400 })
  }
  // Card thumbnail is optional: the media route falls back to the web copy without it.
  const thumb = await toThumbImage(buffer).catch(() => null)
  if (thumb) await supabaseAdmin.storage.from('mementos').upload(thumbPath(filename), thumb, { contentType: 'image/webp', upsert: true })

  const signedUrl = await createArchiveSignedUrl(filename)
  if (!signedUrl) {
    await supabaseAdmin.storage.from('mementos').remove([filename, displayPath(filename), thumbPath(filename)])
    return NextResponse.json({ error: 'The upload could not be made available securely.' }, { status: 500 })
  }

  return NextResponse.json({ path: filename, url: signedUrl })
}
