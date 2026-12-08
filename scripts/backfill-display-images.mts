// One-off: create the web copy (display/<path>.webp) for every archive image uploaded before
// lib/display-image existed. Originals are never touched. Safe to re-run: existing copies are skipped.
// Run: node --env-file=.env.local scripts/backfill-display-images.mts
import { createClient } from '@supabase/supabase-js'
import { displayPath, toDisplayImage } from '../lib/display-image.ts'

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

const done = new Set(await listAll('display'))
const originals = (await listAll('')).filter((name) => !done.has(displayPath(name).slice('display/'.length)))
console.log(`${done.size} copies exist, ${originals.length} to create`)

let before = 0
let after = 0
for (const name of originals) {
  const { data, error } = await bucket.download(name)
  if (error || !data) throw new Error(`download ${name}: ${error?.message}`)
  const input = Buffer.from(await data.arrayBuffer())
  const output = await toDisplayImage(input)
  const upload = await bucket.upload(displayPath(name), output, { contentType: 'image/webp', upsert: true })
  if (upload.error) throw new Error(`upload ${name}: ${upload.error.message}`)
  before += input.length
  after += output.length
  console.log(`${name}: ${(input.length / 1e6).toFixed(2)} MB -> ${(output.length / 1e6).toFixed(2)} MB`)
}
console.log(`total ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`)
