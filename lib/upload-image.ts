import { errorMessage } from '@/lib/form-error'

// .heic is spelled out: Chrome on Windows does not know the type and would grey the files out.
export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif'

export async function uploadImage(file: File): Promise<{ path: string; url: string } | { error: string }> {
  const fallback = 'Upload failed. Check your connection and try again.'
  try {
    const start = await fetch('/api/admin/upload', { method: 'PUT' })
    const slot = await start.json().catch(() => ({}))
    if (!start.ok) return { error: errorMessage(slot.error, fallback) }

    const sent = await fetch(slot.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: file })
    if (!sent.ok) return { error: fallback }

    const response = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ incoming: slot.incoming }),
    })
    const json = await response.json().catch(() => ({}))
    return response.ok ? json : { error: errorMessage(json.error, fallback) }
  } catch {
    return { error: fallback }
  }
}
