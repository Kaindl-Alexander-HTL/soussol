import test from 'node:test'
import assert from 'node:assert/strict'
import ExcelJS from 'exceljs'
import { exportLedger, type LedgerRow } from '../lib/ledger-export.ts'

test('Excel separates receipts and expenses, with editable rows and literal notes', async () => {
  const row: LedgerRow = { line_id: 'a', reference: 'abc', entry_date: '2026-12-23', channel: 'In person',
    method: 'Cash', category: 'Shirt', size: 'M', quantity: 1, amount_cents: 2499, note: '=1+2' }
  const bytes = await exportLedger([row, { ...row, channel: 'Manual', category: 'Drinks', amount_cents: -500 }])
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(bytes)
  const sheet = book.worksheets[0]
  assert.equal(sheet.getCell('B3').result, 24.99)
  assert.equal(sheet.getCell('D3').result, 5)
  assert.equal(sheet.getCell('F3').result, 19.99)
  assert.equal(sheet.getCell('G6').value, 24.99)
  assert.equal(sheet.getCell('H7').value, 5)
  assert.equal(sheet.getCell('I6').value, '=1+2')
  assert.equal(sheet.getCell('I6').formula, undefined)
  assert.equal(sheet.getCell('B3').formula, 'SUM(G6:G1048576)')
  assert.equal(sheet.getCell('G8').value, null)
  assert.equal(sheet.getCell('A6').value?.toString(), new Date('2026-12-23').toString())
})
