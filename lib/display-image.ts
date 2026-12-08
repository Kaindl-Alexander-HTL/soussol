import sharp from 'sharp'

// Web copy of an archive object; the original stays untouched for downloads.
export function displayPath(path: string): string {
  return `display/${path}.webp`
}

// 1600px long edge covers a full-HD lightbox and retina phones at ~5–10% of a camera original.
export function toDisplayImage(input: Buffer): Promise<Buffer> {
  // 50 MP cap (sharp's default is 268 MP): a small PNG that unpacks to a huge bitmap must not exhaust the function's memory.
  return sharp(input, { animated: true, limitInputPixels: 50_000_000 })
    .rotate()
    .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 78 })
    .toBuffer()
}
