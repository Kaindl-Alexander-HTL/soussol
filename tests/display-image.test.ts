import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import { displayPath, thumbPath, toDisplayImage, toThumbImage } from '../lib/display-image.ts'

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
