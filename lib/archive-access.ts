export type ArchiveVisibility = 'public' | 'outer' | 'inner'

export function archiveVisibilities(role: 'surrounding' | 'outer' | 'inner' | null): ArchiveVisibility[] {
  if (role === 'inner') return ['public', 'outer', 'inner']
  if (role === 'outer') return ['public', 'outer']
  return ['public']
}

export function canViewArchiveEntry(
  entry: { visibility: string | null; is_visible: boolean },
  role: 'surrounding' | 'outer' | 'inner' | null,
): boolean {
  return entry.is_visible && archiveVisibilities(role).some((visibility) => visibility === entry.visibility)
}
