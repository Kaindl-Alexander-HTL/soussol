import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { z } from 'zod'
import { getAdminUser } from '@/lib/admin'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { createArchiveSignedUrl } from '@/lib/archive-media'
import { displayPath, readUpload, thumbPath, toDisplayImage, toThumbImage } from '@/lib/display-image'

const MAX_SIZE_BYTES = 25 * 1024 * 1024 // 25 MB: a 48 MP iPhone photo is around 15 MB
const processSchema = z.object({ incoming: z.string().regex(/^incoming\/[0-9a-f-]{36}$/) })

// Step 1: hand out a one-time URL. The file goes straight to storage, because Vercel rejects
// request bodies over 4.5 MB — less than many phone photos.
export async function PUT() {
  if (!(await getAdminUser())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const incoming = `incoming/${randomUUID()}`
  const { data, error } = await supabaseAdmin.storage.from('mementos').createSignedUploadUrl(incoming)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ incoming, uploadUrl: data.signedUrl })
}

// Step 2: check the uploaded file, convert HEIC, store original + web copies under the final name.
export async function POST(request: NextRequest) {
  if (!(await getAdminUser())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = processSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'No file found.' }, { status: 400 })
  const { incoming } = parsed.data
  const bucket = supabaseAdmin.storage.from('mementos')

  try {
    const { data: file } = await bucket.download(incoming)
    if (!file) return NextResponse.json({ error: 'No file found.' }, { status: 400 })
    if (file.size > MAX_SIZE_BYTES) return NextResponse.json({ error: 'File too large (max. 25 MB).' }, { status: 400 })

    const image = await readUpload(Buffer.from(await file.arrayBuffer())).catch(() => null)
    if (!image) return NextResponse.json({ error: 'Only JPG, PNG, WebP, GIF, and HEIC images are allowed.' }, { status: 400 })

    const filename = `${randomUUID()}.${image.ext}`
    const { error } = await bucket.upload(filename, image.buffer, { contentType: image.contentType, upsert: false })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // Readers and the shop get the small copy; without it the upload is not usable.
    const display = await toDisplayImage(image.buffer).catch(() => null)
    const displayError = display
      ? (await bucket.upload(displayPath(filename), display, { contentType: 'image/webp', upsert: true })).error
      : true
    if (displayError) {
      await bucket.remove([filename])
      return NextResponse.json({ error: 'The image could not be processed.' }, { status: 400 })
    }
    // Card thumbnail is optional: the media route falls back to the web copy without it.
    const thumb = await toThumbImage(image.buffer).catch(() => null)
    if (thumb) await bucket.upload(thumbPath(filename), thumb, { contentType: 'image/webp', upsert: true })

    const signedUrl = await createArchiveSignedUrl(filename)
    if (!signedUrl) {
      await bucket.remove([filename, displayPath(filename), thumbPath(filename)])
      return NextResponse.json({ error: 'The upload could not be made available securely.' }, { status: 500 })
    }
    return NextResponse.json({ path: filename, url: signedUrl })
  } finally {
    await bucket.remove([incoming])
  }
}
