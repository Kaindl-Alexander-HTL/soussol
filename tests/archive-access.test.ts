import assert from 'node:assert/strict'
import test from 'node:test'
import { archiveVisibilities, canOpenGalleryLink, canViewArchiveEntry, safeGalleryUrl } from '../lib/archive-access.ts'

test('guests and surrounding members only see public archive entries', () => {
  for (const role of [null, 'surrounding'] as const) {
    assert.deepEqual(archiveVisibilities(role), ['public'])
    assert.equal(canViewArchiveEntry({ visibility: 'outer', is_visible: true }, role), false)
    assert.equal(canViewArchiveEntry({ visibility: 'inner', is_visible: true }, role), false)
  }
})

test('outer includes public and outer, while inner includes all three levels', () => {
  assert.deepEqual(archiveVisibilities('outer'), ['public', 'outer'])
  assert.deepEqual(archiveVisibilities('inner'), ['public', 'outer', 'inner'])
  assert.equal(canViewArchiveEntry({ visibility: 'inner', is_visible: true }, 'outer'), false)
  assert.equal(canViewArchiveEntry({ visibility: 'outer', is_visible: true }, 'inner'), true)
  assert.equal(canViewArchiveEntry({ visibility: 'public', is_visible: true }, null), true)
})

test('hidden entries and unknown visibility are denied, including for inner members', () => {
  assert.equal(canViewArchiveEntry({ visibility: 'public', is_visible: false }, 'inner'), false)
  assert.equal(canViewArchiveEntry({ visibility: 'unknown', is_visible: true }, 'inner'), false)
  assert.equal(canViewArchiveEntry({ visibility: null, is_visible: true }, null), false)
})

test('only outer and inner members can open external gallery links', () => {
  assert.equal(canOpenGalleryLink(null), false)
  assert.equal(canOpenGalleryLink('surrounding'), false)
  assert.equal(canOpenGalleryLink('outer'), true)
  assert.equal(canOpenGalleryLink('inner'), true)
})

test('safeGalleryUrl normalises Picdrop links and rejects unsafe schemes', () => {
  assert.equal(safeGalleryUrl('https://www.picdrop.com/tim/linz-01'), 'https://www.picdrop.com/tim/linz-01')
  assert.equal(safeGalleryUrl('  picdrop.com/tim/linz-01 '), 'https://picdrop.com/tim/linz-01')
  assert.equal(safeGalleryUrl(''), null)
  assert.equal(safeGalleryUrl(null), null)
  assert.equal(safeGalleryUrl('http://picdrop.com/tim/linz-01'), null)
  assert.equal(safeGalleryUrl('javascript:alert(1)'), null)
  assert.equal(safeGalleryUrl('data:text/html,hi'), null)
})
