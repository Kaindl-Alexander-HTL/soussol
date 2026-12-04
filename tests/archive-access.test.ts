import assert from 'node:assert/strict'
import test from 'node:test'
import { archiveVisibilities, canViewArchiveEntry } from '../lib/archive-access.ts'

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
