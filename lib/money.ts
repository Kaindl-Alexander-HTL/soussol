// Admin form input parsing. The API validates again (zod); this gives instant, readable feedback.

// "12", "12,5", "12.50" -> cents. Anything else (letters, 3 decimals, negatives) -> null.
export function parseEuro(value: string): number | null {
  const match = value.trim().match(/^(\d{1,5})(?:[.,](\d{1,2}))?$/)
  if (!match) return null
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}

// Shop and ticket prices: 0,50 € (Stripe minimum) up to 10.000 €.
export function priceError(value: string): string {
  if (value.trim() === '') return ''
  const cents = parseEuro(value)
  if (cents === null) return 'Price must be a number, e.g. 25 or 24,90.'
  if (cents < 50 || cents > 1_000_000) return 'Price must be between 0,50 € and 10.000 €.'
  return ''
}

// Digits, comma and dot only: letters never reach the field.
export function priceInput(value: string): string {
  return value.replace(/[^\d.,]/g, '')
}

// Whole number >= min, or null.
export function parseCount(value: string, min = 0): number | null {
  const v = value.trim()
  return /^\d{1,6}$/.test(v) && Number(v) >= min ? Number(v) : null
}
