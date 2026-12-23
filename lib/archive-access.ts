export type ArchiveVisibility = 'public' | 'outer' | 'inner'
export type ArchiveRole = 'surrounding' | 'outer' | 'inner' | null

export function archiveVisibilities(role: ArchiveRole): ArchiveVisibility[] {
  if (role === 'inner') return ['public', 'outer', 'inner']
  if (role === 'outer') return ['public', 'outer']
  return ['public']
}

export function canViewArchiveEntry(
  entry: { visibility: string | null; is_visible: boolean },
  role: ArchiveRole,
): boolean {
  return entry.is_visible && archiveVisibilities(role).some((visibility) => visibility === entry.visibility)
}

export function canOpenGalleryLink(role: ArchiveRole): boolean {
  return role === 'outer' || role === 'inner'
}

// Accepts https:// links (and bare host/path like picdrop.com/... -> https://...) while rejecting javascript:/http:.
export function safeGalleryUrl(raw: string | null | undefined): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  const candidate = trimmed.includes('://') ? trimmed : /^[^/\s:]+(\.[^/\s:]+)+(\/|$)/.test(trimmed) ? `https://${trimmed}` : trimmed
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol !== 'https:' || !parsed.hostname.includes('.')) return null
    return parsed.toString()
  } catch {
    return null
  }
}
