import { unstable_cache } from 'next/cache'
import { createClient } from '@supabase/supabase-js'

export type SettingsMap = Record<string, unknown>

// Every page reads settings (the root layout needs the font). Cached and without cookies, so the
// public pages can be served from the CDN; saving in the admin clears it (tag "settings").
// Errors are thrown, never cached: Next keeps serving the last good version.
const loadSettings = unstable_cache(
  async (keys: string[]): Promise<SettingsMap> => {
    // Die settings-Tabelle ist per RLS öffentlich lesbar — hier liegt nur Inhalt, keine Geheimnisse.
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } })
    const { data, error } = await supabase.from('settings').select('key, value').in('key', keys)
    if (error) throw new Error(`Could not load settings: ${error.message}`)
    return Object.fromEntries(data.map((row) => [row.key, row.value]))
  },
  ['settings'],
  { tags: ['settings'], revalidate: 300 },
)

// Liest mehrere Settings in einem Query.
export async function getSettings(keys: string[]): Promise<SettingsMap> {
  return loadSettings(keys)
}

// Leere oder fehlende Werte fallen auf den im Code hinterlegten Text zurück,
// damit eine versehentlich leergeräumte Einstellung keine leere Seite erzeugt.
export function text(map: SettingsMap, key: string, fallback: string): string {
  const value = map[key]
  return typeof value === 'string' && value.trim() ? value : fallback
}
