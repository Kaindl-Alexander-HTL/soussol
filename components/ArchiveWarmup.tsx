'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { allowBackgroundImages, warmPreviews } from '@/lib/archive-loading'

function loadImage(url: string) {
  return new Promise<void>((resolve) => {
    const image = new Image()
    image.fetchPriority = 'low'
    image.onload = image.onerror = () => resolve()
    image.src = url
  })
}

export function ArchiveWarmup() {
  const path = usePathname()
  const scope = path === '/admin' ? 'admin' : ['/', '/upcoming', '/shop'].includes(path) ? 'reader' : null
  const warmed = useRef(new Set<string>())
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: Parameters<typeof allowBackgroundImages>[0] }).connection
    if (!scope || warmed.current.has(scope) || !allowBackgroundImages(connection)) return
    const controller = new AbortController()
    const stopped = () => controller.signal.aborted || document.hidden
    let idle: number | undefined
    let timer: number | undefined
    async function start() {
      if (stopped()) return
      const response = await fetch('/api/archive-previews' + (scope === 'admin' ? '?admin' : ''), {
        signal: controller.signal, priority: 'low',
      })
      if (!response.ok) return
      const urls: string[] = await response.json()
      await warmPreviews(urls, loadImage, stopped)
      if (!stopped() && urls.length) warmed.current.add(scope!)
    }
    function schedule() {
      const run = () => { void start().catch(() => undefined) }
      if (window.requestIdleCallback) idle = window.requestIdleCallback(run, { timeout: 3000 })
      else timer = window.setTimeout(run, 1200)
    }
    if (document.readyState === 'complete') schedule()
    else window.addEventListener('load', schedule, { once: true })
    return () => {
      controller.abort()
      window.removeEventListener('load', schedule)
      if (idle !== undefined) window.cancelIdleCallback(idle)
      window.clearTimeout(timer)
    }
  }, [scope])
  return null
}
