import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'

import { hashPassword, verifyPassword } from '../lib/password.ts'
import { signCookie, verifyCookie } from '../lib/access-cookie.ts'

process.env.ACCESS_COOKIE_SECRET = 'test-secret'
const ID = '3f2a9c1b-0000-4000-8000-000000000000'

test('password hash verifies the right password only', async () => {
  const stored = await hashPassword('correct horse battery')
  assert.match(stored, /^scrypt\$16384\$8\$1\$/)
  assert.equal(await verifyPassword('correct horse battery', stored), true)
  assert.equal(await verifyPassword('correct horse batterY', stored), false)
  assert.notEqual(await hashPassword('correct horse battery'), stored, 'salted')
})

test('missing or malformed hashes never verify', async () => {
  assert.equal(await verifyPassword('anything', null), false)
  assert.equal(await verifyPassword('anything', 'scrypt$1$2'), false)
  assert.equal(await verifyPassword('anything', 'bcrypt$x$y$z$a$b'), false)
})

test('cookie carries the session version and rejects tampering', () => {
  const cookie = signCookie(ID, 3)
  assert.deepEqual(verifyCookie(cookie), { valid: true, memberId: ID, version: 3 })
  assert.equal(verifyCookie(cookie.replace(`${ID}.3.`, `${ID}.4.`)).valid, false)
  assert.equal(verifyCookie(`${ID}.3`).valid, false)
})

test('legacy cookies without version stay valid as version 1', () => {
  const legacy = `${ID}.${createHmac('sha256', 'test-secret').update(ID).digest('hex')}`
  assert.deepEqual(verifyCookie(legacy), { valid: true, memberId: ID, version: 1 })
})

test('reset cookie is bound to the member and expires', async () => {
  const { signResetCookie, verifyResetCookie } = await import('../lib/access-cookie.ts')
  const now = 1_000_000
  const cookie = signResetCookie(ID, now + 60_000)
  assert.equal(verifyResetCookie(cookie, ID, now), true)
  assert.equal(verifyResetCookie(cookie, ID, now + 60_000), false, 'expired')
  assert.equal(verifyResetCookie(cookie, '00000000-0000-4000-8000-000000000000', now), false, 'other member')
  assert.equal(verifyResetCookie(cookie.replace(`.${now + 60_000}.`, `.${now + 9e9}.`), ID, now), false, 'tampered expiry')
  assert.equal(verifyResetCookie(signCookie(ID, 1), ID, now), false, 'session cookie is not a reset cookie')
  assert.equal(verifyResetCookie(undefined, ID, now), false)
})
