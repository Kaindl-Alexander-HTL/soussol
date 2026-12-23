import decodeHeic from 'heic-decode'
import sharp from 'sharp'

// 50 MP cap (sharp's default is 268 MP): a small PNG that unpacks to a huge bitmap must not exhaust the function's memory.
const MAX_PIXELS = 50_000_000

// Web copy of an archive object; the original stays untouched for downloads.
export function displayPath(path: string): string {
  return `display/${path}.webp`
}

// Small copy for the ~200px archive cards (grid, canvas, detail card).
export function thumbPath(path: string): string {
  return `thumb/${path}.webp`
}

// 1600px long edge covers a full-HD lightbox and retina phones at ~5–10% of a camera original.
export function toDisplayImage(input: Buffer): Promise<Buffer> {
  return toWebp(input, 1600, 78)
}

// 640px covers a 200px card at 3x pixel density (or scaled up on the canvas).
export function toThumbImage(input: Buffer): Promise<Buffer> {
  return toWebp(input, 640, 72)
}

function toWebp(input: Buffer, size: number, quality: number): Promise<Buffer> {
  return sharp(input, { animated: true, limitInputPixels: MAX_PIXELS })
    .rotate()
    .resize(size, size, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality })
    .toBuffer()
}

const TYPES: Record<string, { ext: string; contentType: string }> = {
  jpeg: { ext: 'jpg', contentType: 'image/jpeg' },
  png: { ext: 'png', contentType: 'image/png' },
  webp: { ext: 'webp', contentType: 'image/webp' },
  gif: { ext: 'gif', contentType: 'image/gif' },
}

// iPhones save HEIC, which only Safari can show. The type comes from the bytes, not the file name.
function isHeic(input: Buffer): boolean {
  return input.toString('latin1', 4, 8) === 'ftyp' && /^(heic|heix|hevc|hevx|mif1|msf1)$/.test(input.toString('latin1', 8, 12))
}

// What we store as the original: accepted formats untouched, HEIC as an upright high-quality JPEG.
export async function readUpload(input: Buffer): Promise<{ buffer: Buffer; ext: string; contentType: string }> {
  if (isHeic(input)) {
    // Decoding applies the photo's rotation already.
    const { width, height, data } = await decodeHeic({ buffer: input })
    const buffer = await sharp(Buffer.from(data), { raw: { width, height, channels: 4 }, limitInputPixels: MAX_PIXELS })
      .jpeg({ quality: 92 })
      .toBuffer()
    return { buffer, ...TYPES.jpeg }
  }
  const { format } = await sharp(input).metadata()
  const type = TYPES[format ?? '']
  if (!type) throw new Error(`Unsupported image format: ${format}`)
  return { buffer: input, ...type }
}
