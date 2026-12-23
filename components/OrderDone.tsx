'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { motion, MotionConfig } from 'framer-motion'
import { CART_KEY, CHECKOUT_KEY } from '@/components/ShopView'

const SPARKS = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2)

// Landing page after a paid Stripe checkout: the checkmark draws itself, sparks fly out.
type DoneLink = { href: string; label: string }

export function OrderDone({ message, primary, secondary, clearCart = false }: { message: string; primary: DoneLink; secondary: DoneLink; clearCart?: boolean }) {
  useEffect(() => {
    if (clearCart) {
      localStorage.removeItem(CART_KEY)
      localStorage.removeItem(CHECKOUT_KEY)
    }
    navigator.vibrate?.([12, 60, 24])
  }, [clearCart])

  return (
    <MotionConfig reducedMotion="user">
      <main className="flex min-h-screen flex-col items-center justify-center px-6 pt-24 pb-40 text-center">
        <div className="relative h-36 w-36">
          {SPARKS.map((angle, i) => (
            <motion.span
              key={i}
              aria-hidden="true"
              className="absolute top-1/2 left-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-paper"
              initial={{ x: 0, y: 0, opacity: 0, scale: 0 }}
              animate={{ x: Math.cos(angle) * 110, y: Math.sin(angle) * 110, opacity: [0, 1, 0], scale: [0, 1.4, 0.4] }}
              transition={{ delay: 0.75, duration: 0.9, ease: 'easeOut' }}
            />
          ))}
          <motion.div
            className="absolute inset-0"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: [0.6, 1.12, 1], opacity: 1 }}
            transition={{ duration: 0.6, times: [0, 0.6, 1], ease: 'easeOut' }}
          >
            <svg viewBox="0 0 120 120" className="h-full w-full" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <motion.circle
                cx="60" cy="60" r="54" strokeWidth="3" className="text-paper/30"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, ease: 'easeInOut' }}
              />
              <motion.path
                d="M36 62 53 78 86 44" strokeWidth="6" className="text-paper"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.45, duration: 0.4, ease: [0.65, 0, 0.35, 1] }}
              />
            </svg>
          </motion.div>
        </div>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.5 }}>
          <h1 className="mt-10 font-serif italic text-5xl text-paper sm:text-6xl">Done.</h1>
          <p role="status" className="mx-auto mt-5 max-w-sm font-sans text-sm text-smoke">
            {message}
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
            <Link href={primary.href} className="btn-primary">{primary.label}</Link>
            <Link href={secondary.href} className="inline-flex min-h-11 items-center font-sans text-[13px] tracking-[0.2em] text-smoke uppercase hover:text-paper">{secondary.label}</Link>
          </div>
        </motion.div>
      </main>
    </MotionConfig>
  )
}
