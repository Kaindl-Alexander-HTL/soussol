import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import sharp from 'sharp'
import { displayPath, readUpload, thumbPath, toDisplayImage, toThumbImage } from '../lib/display-image.ts'

test('display copies live next to the original under display/', () => {
  assert.equal(displayPath('abc.jpg'), 'display/abc.jpg.webp')
})

test('large photos shrink to a 1600px webp, small ones are not enlarged', async () => {
  const big = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: '#884422' } }).jpeg().toBuffer()
  const out = await sharp(await toDisplayImage(big)).metadata()
  assert.deepEqual([out.format, out.width, out.height], ['webp', 1600, 1200])

  const small = await sharp({ create: { width: 300, height: 400, channels: 4, background: '#00000000' } }).png().toBuffer()
  const outSmall = await sharp(await toDisplayImage(small)).metadata()
  assert.deepEqual([outSmall.width, outSmall.height, outSmall.hasAlpha], [300, 400, true])
})

test('invalid image data is rejected', async () => {
  await assert.rejects(toDisplayImage(Buffer.from('not an image')))
})

test('card thumbnails are a 640px webp under thumb/', async () => {
  assert.equal(thumbPath('abc.jpg'), 'thumb/abc.jpg.webp')
  const big = await sharp({ create: { width: 3000, height: 4000, channels: 3, background: '#224488' } }).jpeg().toBuffer()
  const out = await sharp(await toThumbImage(big)).metadata()
  assert.deepEqual([out.format, out.width, out.height], ['webp', 480, 640])
})

test('iPhone HEIC becomes an upright JPEG, whatever the file is called', async () => {
  // Fixture: 256x192, red left half, blue right half, tagged "rotate 90° clockwise".
  const out = await readUpload(readFileSync(new URL('./fixtures/iphone.heic', import.meta.url)))
  assert.deepEqual([out.ext, out.contentType], ['jpg', 'image/jpeg'])
  const { data, info } = await sharp(out.buffer).raw().toBuffer({ resolveWithObject: true })
  assert.deepEqual([info.width, info.height], [192, 256])
  const redAt = (x: number, y: number) => data[(y * info.width + x) * info.channels] > 128
  assert.equal(redAt(96, 20), true, 'red half is on top')
  assert.equal(redAt(96, 236), false, 'blue half is at the bottom')
})

test('accepted formats stay untouched, everything else is refused', async () => {
  const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#fff' } }).png().toBuffer()
  assert.deepEqual(await readUpload(png), { buffer: png, ext: 'png', contentType: 'image/png' })
  await assert.rejects(readUpload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>')))
  await assert.rejects(readUpload(Buffer.from('not an image')))
})
