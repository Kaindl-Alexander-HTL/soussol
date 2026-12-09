import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCount, parseEuro, priceError, priceInput } from '../lib/money.ts'

test('euro amounts parse to cents', () => {
  assert.equal(parseEuro('25'), 2500)
  assert.equal(parseEuro('24,9'), 2490)
  assert.equal(parseEuro(' 24.90 '), 2490)
  for (const bad of ['', 'abc', '12a', '1,234', '-5', '1.000,00', ',5']) assert.equal(parseEuro(bad), null, bad)
})

test('price errors name the problem', () => {
  assert.equal(priceError(''), '')
  assert.equal(priceError('19,90'), '')
  assert.match(priceError('zwölf'), /number/)
  assert.match(priceError('0,10'), /0,50/)
  assert.match(priceError('20000'), /10\.000/)
})

test('price input drops letters', () => {
  assert.equal(priceInput('1a2,5€'), '12,5')
})

test('counts are whole numbers at or above min', () => {
  assert.equal(parseCount('3', 1), 3)
  assert.equal(parseCount('0', 1), null)
  assert.equal(parseCount('2.5'), null)
  assert.equal(parseCount('1e3'), null)
})
