'use client'

import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { usePathname } from 'next/navigation'

const EASE = [0.22, 1, 0.36, 1] as const

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const reduced = useReducedMotion()
  const [navFrom, setNavFrom] = useState<string | null>(null)
  const [navId, setNavId] = useState(0)

  // True only while still on the outgoing route; flips to false on the first render of the next route.
  const navigating = navFrom === pathname

  // Give instant subtle feedback on internal link clicks so dynamic pages never feel dead
  // during the server round-trip. Safety timer prevents a stuck state if navigation aborts.
  useEffect(() => {
    if (reduced) return
    let safety: number | undefined

    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const anchor = (event.target as HTMLElement | null)?.closest('a')
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return
      const href = anchor.getAttribute('href')
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return
      let target: URL
      try {
        target = new URL(anchor.href, window.location.href)
      } catch {
        return
      }
      if (target.origin !== window.location.origin || target.pathname === window.location.pathname) return

      setNavId((id) => id + 1)
      setNavFrom(window.location.pathname)
      window.clearTimeout(safety)
      safety = window.setTimeout(() => setNavFrom(null), 4500)
    }

    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.clearTimeout(safety)
    }
  }, [reduced])

  if (reduced) return <>{children}</>

  return (
    <>
      {/* Razor-thin paper hairline at the top edge: immediate feedback while the next route loads */}
      {navId > 0 && (
        <motion.div
          key={navId}
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[1.5px] origin-left bg-paper/75 will-change-transform"
          initial={{ scaleX: 0, opacity: 0.9 }}
          animate={navigating ? { scaleX: 0.78, opacity: 0.9 } : { scaleX: 1, opacity: 0 }}
          transition={
            navigating
              ? { scaleX: { duration: 1.4, ease: EASE }, opacity: { duration: 0.1 } }
              : { scaleX: { duration: 0.2, ease: EASE }, opacity: { duration: 0.28, delay: 0.08 } }
          }
        />
      )}

      {/* Gentle cross-dissolve on route change (opacity only so fixed nav/video never shift) */}
      <motion.div
        key={pathname}
        initial={{ opacity: 0.18 }}
        animate={{ opacity: navigating ? 0.72 : 1 }}
        transition={{ duration: navigating ? 0.16 : 0.34, ease: EASE }}
      >
        {children}
      </motion.div>
    </>
  )
}
