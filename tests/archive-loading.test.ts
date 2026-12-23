import test from 'node:test'
import assert from 'node:assert/strict'
import { allowBackgroundImages, thumbnailUrl, warmPreviews } from '../lib/archive-loading.ts'

test('card and gallery previews share cache keys without changing external links', () => {
  assert.equal(thumbnailUrl('/api/archive-media/id'), '/api/archive-media/id?thumb')
  assert.equal(thumbnailUrl('/api/archive-media/id?photo=p'), '/api/archive-media/id?photo=p&thumb')
  assert.equal(thumbnailUrl('https://example.com/image'), 'https://example.com/image')
})

test('background images respect data saving and slow connections', () => {
  assert.ok(allowBackgroundImages())
  assert.ok(allowBackgroundImages({ effectiveType: '4g' }))
  assert.equal(allowBackgroundImages({ saveData: true }), false)
  assert.equal(allowBackgroundImages({ effectiveType: '3g' }), false)
})

test('at most two downloads at once and eight unique images, even after errors', async () => {
  const seen: string[] = []
  let active = 0, peak = 0
  await warmPreviews(['a', 'a', ...'bcdefghijkl'], async url => {
    seen.push(url)
    peak = Math.max(peak, ++active)
    await new Promise(resolve => setImmediate(resolve))
    active--
    if (url === 'b') throw Error('offline')
  }, () => false)
  assert.equal(peak, 2)
  assert.equal(seen.join(''), 'abcdefgh')
})

test('no more speculative downloads after leaving the page', async () => {
  const seen: string[] = []
  await warmPreviews(['a', 'b', 'c'], async url => { seen.push(url) }, () => seen.length >= 2)
  assert.deepEqual(seen, ['a', 'b'])
})
