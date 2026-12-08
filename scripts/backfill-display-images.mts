// Create the web copy (display/<path>.webp) and card thumbnail (thumb/<path>.webp) for every archive
// image uploaded before they existed. Originals are never touched. Safe to re-run: existing copies are skipped.
// Run: node --env-file=.env.local scripts/backfill-display-images.mts
import { createClient } from '@supabase/supabase-js'
import { displayPath, thumbPath, toDisplayImage, toThumbImage } from '../lib/display-image.ts'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
const bucket = supabase.storage.from('mementos')

async function listAll(prefix: string) {
  const names: string[] = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await bucket.list(prefix, { limit: 1000, offset })
    if (error) throw new Error(`list ${prefix || '/'}: ${error.message}`)
    // Folders come back with id === null; uploads all live at the bucket root.
    names.push(...data.filter((item) => item.id !== null).map((item) => item.name))
    if (data.length < 1000) return names
  }
}

const originals = await listAll('')
for (const [folder, toPath, convert] of [
  ['display', displayPath, toDisplayImage],
  ['thumb', thumbPath, toThumbImage],
] as const) {
  const done = new Set((await listAll(folder)).map((name) => `${folder}/${name}`))
  const todo = originals.filter((name) => !done.has(toPath(name)))
  console.log(`${folder}: ${done.size} copies exist, ${todo.length} to create`)
  let before = 0
  let after = 0
  for (const name of todo) {
    const { data, error } = await bucket.download(name)
    if (error || !data) throw new Error(`download ${name}: ${error?.message}`)
    const input = Buffer.from(await data.arrayBuffer())
    const output = await convert(input)
    const upload = await bucket.upload(toPath(name), output, { contentType: 'image/webp', upsert: true })
    if (upload.error) throw new Error(`upload ${name}: ${upload.error.message}`)
    before += input.length
    after += output.length
    console.log(`${toPath(name)}: ${(input.length / 1e6).toFixed(2)} MB -> ${(output.length / 1e6).toFixed(3)} MB`)
  }
  console.log(`${folder} total ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`)
}
