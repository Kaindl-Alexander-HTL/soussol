import sharp from 'sharp'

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
  // 50 MP cap (sharp's default is 268 MP): a small PNG that unpacks to a huge bitmap must not exhaust the function's memory.
  return sharp(input, { animated: true, limitInputPixels: 50_000_000 })
    .rotate()
    .resize(size, size, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality })
    .toBuffer()
}
