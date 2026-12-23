import ExcelJS from 'exceljs'

export type LedgerRow = {
  line_id: string
  reference: string
  entry_date: string
  channel: 'In person' | 'Online' | 'Ticket' | 'Manual'
  method: string | null
  category: string
  size: string | null
  quantity: number | null
  amount_cents: number
  note: string | null
}

export async function exportLedger(rows: LedgerRow[]) {
  const book = new ExcelJS.Workbook()
  book.calcProperties.fullCalcOnLoad = true
  const sheet = book.addWorksheet('Kassenbuch', { views: [{ state: 'frozen', ySplit: 5, showGridLines: false }] })
  const money = '#,##0.00 "€";[Red](#,##0.00 "€");"-"'
  const columns = ['Datum', 'Verkauf', 'Zahlungsart', 'Artikel / Kategorie', 'Größe', 'Menge', 'Einnahmen', 'Ausgaben', 'Notizen', 'Referenz']
  sheet.columns = [16, 16, 16, 32, 12, 10, 19, 19, 48, 40].map(width => ({ width }))
  sheet.getColumn(1).numFmt = 'dd.mm.yyyy'
  for (const n of [7, 8]) sheet.getColumn(n).numFmt = money
  sheet.mergeCells('A1:J1')
  sheet.getCell('A1').value = 'SOUS SOL    /    Einnahmen und Ausgaben'
  sheet.getRow(1).height = 32
  sheet.mergeCells('A2:J2')
  sheet.getCell('A2').value = 'Alle Zeiträume · Vor Gebühren · Stornierte und erstattete Käufe ausgenommen. Eigene Beträge positiv in eine der beiden Spalten eintragen.'
  sheet.getRow(2).height = 24
  const income = rows.reduce((sum, r) => sum + Math.max(0, r.amount_cents), 0)
  const expenses = rows.reduce((sum, r) => sum + Math.max(0, -r.amount_cents), 0)
  sheet.getRow(3).values = ['Einnahmen', { formula: 'SUM(G6:G1048576)', result: income / 100 },
    'Ausgaben', { formula: 'SUM(H6:H1048576)', result: expenses / 100 },
    'Saldo', { formula: 'B3-D3', result: (income - expenses) / 100 }]
  sheet.mergeCells('F3:G3')
  for (const address of ['B3','D3','F3']) sheet.getCell(address).numFmt = money
  sheet.getRow(3).height = 26
  sheet.getRow(3).font = { bold: true, color: { argb: 'FF126554' } }
  sheet.getRow(5).values = columns
  for (const n of [1, 5]) {
    const row = sheet.getRow(n)
    row.font = { bold: true, size: n === 1 ? 16 : 11, color: { argb: 'FFFFFFFF' } }
    row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF172527' } }
    row.alignment = { vertical: 'middle' }
  }
  sheet.getRow(5).height = 23
  const channels = { 'In person': 'Vor Ort', Online: 'Online', Ticket: 'Ticket', Manual: 'Manuell' }
  for (const r of rows) {
    const row = sheet.addRow([new Date(r.entry_date + 'T00:00:00Z'), channels[r.channel],
      r.method === 'Cash' ? 'Bar' : r.method === 'Other' ? 'Sonstige' : r.method,
      r.category, r.size, r.quantity, r.amount_cents > 0 ? r.amount_cents / 100 : null,
      r.amount_cents < 0 ? -r.amount_cents / 100 : null, r.note, r.reference])
    row.alignment = { vertical: 'middle', wrapText: true }
    row.height = 18 * Math.max(1, Math.ceil(r.category.length / 26), Math.ceil((r.note?.length ?? 0) / 40))
    if (row.number % 2 === 0) row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF5F3' } }
  }
  const last = sheet.rowCount
  for (let i = 1; i <= 50; i++) {
    const row = sheet.getRow(last + i)
    row.height = 20
    for (let col = 1; col <= 9; col++) {
      const cell = row.getCell(col)
      cell.font = { color: { argb: 'FF20569B' } }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F6FC' } }
    }
  }
  sheet.autoFilter = 'A5:J' + (last + 50)
  return book.xlsx.writeBuffer()
}
