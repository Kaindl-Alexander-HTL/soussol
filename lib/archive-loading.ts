export const PREVIEW_LIMIT = 8

export function thumbnailUrl(url: string) {
  return url.startsWith('/api/archive-media/') ? url + (url.includes('?') ? '&' : '?') + 'thumb' : url
}

export function allowBackgroundImages(connection?: { saveData?: boolean; effectiveType?: string }) {
  return !connection?.saveData && !['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '')
}

// Refill each slot independently so a slow photo cannot block the next one.
export async function warmPreviews(urls: string[], load: (url: string) => Promise<void>, stopped: () => boolean) {
  const queue = [...new Set(urls)].slice(0, PREVIEW_LIMIT)
  async function worker() {
    while (!stopped()) {
      const url = queue.shift()
      if (!url) return
      await load(url).catch(() => undefined)
    }
  }
  await Promise.all([worker(), worker()])
}
