import type { SettingsMap } from '@/lib/settings'

export const LEGAL_ADDRESS = {
  name: 'Tim Tanzer',
  phone: '+43 677 62514667',
  fileNumber: '1055852',
  street: 'Großambergstraße 31a',
  postalCode: '4048',
  city: 'Puchenau',
  country: 'Austria',
} as const

export function legalContactEmail(settings: SettingsMap): string | null {
  const value = settings.contact_email
  if (typeof value !== 'string') return null
  const email = value.trim()
  return email || null
}
