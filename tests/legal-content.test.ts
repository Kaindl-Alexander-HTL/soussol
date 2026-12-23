import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { LEGAL_ADDRESS, legalContactEmail } from '../lib/legal.ts'

test('uses the requested legal street address', () => {
  assert.equal(LEGAL_ADDRESS.street, 'Großambergstraße 31a')
  assert.equal(LEGAL_ADDRESS.postalCode, '4048')
  assert.equal(LEGAL_ADDRESS.city, 'Puchenau')
})

test('uses the configured SOUS SOL contact email', () => {
  assert.equal(legalContactEmail({ contact_email: '  hello@soussol.example  ' }), 'hello@soussol.example')
  assert.equal(legalContactEmail({ contact_email: '' }), null)
  assert.equal(legalContactEmail({}), null)
})

test('legal pages contain no former private contact details', () => {
  const legalSource = [
    readFileSync(new URL('../app/impressum/page.tsx', import.meta.url), 'utf8'),
    readFileSync(new URL('../app/datenschutz/page.tsx', import.meta.url), 'utf8'),
  ].join('\n')
  assert.doesNotMatch(legalSource, /tim\.tobs24@gmail\.com/i)
  assert.doesNotMatch(legalSource, /Mittelpromende/i)
})

test('legal pages read contact_email past the anon settings allowlist', () => {
  for (const page of ['../app/impressum/page.tsx', '../app/datenschutz/page.tsx']) {
    const source = readFileSync(new URL(page, import.meta.url), 'utf8')
    assert.match(source, /getLegalContactEmail\(\)/)
    assert.doesNotMatch(source, /getSettings\(\[\s*'contact_email'/)
  }
})

test('legal notice identifies the sole proprietor without a commercial register suffix', () => {
  const page = readFileSync(new URL('../app/impressum/page.tsx', import.meta.url), 'utf8')
  assert.match(page, /sole proprietorship/)
  assert.doesNotMatch(page, /e\.U\.|private initiative|No commercial/)
  assert.match(page, /LEGAL_ADDRESS.phone/)
  assert.match(page, /LEGAL_ADDRESS.fileNumber/)
})

test('shop has a public withdrawal route and a separate confirmation step', () => {
  const shop = readFileSync(new URL('../components/ShopView.tsx', import.meta.url), 'utf8')
  const form = readFileSync(new URL('../components/WithdrawalForm.tsx', import.meta.url), 'utf8')
  assert.match(shop, /href="\/shop\/withdraw"/)
  assert.match(form, /Confirm withdrawal/)
  assert.match(form, /if \(!review\) return setReview\(true\)/)
})
