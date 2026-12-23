'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { BackgroundVideo } from '@/components/BackgroundVideo'
import { LongPressCircle } from '@/components/LongPressCircle'

const ease = [0.22, 1, 0.36, 1] as const

export function LandingPage({
  paragraphs,
  instagramUrl,
  stravaUrl,
  footerCredit,
}: {
  paragraphs: string[]
  instagramUrl: string
  stravaUrl: string
  footerCredit: string
}) {
  // Stagger timing
  const paraDelay = (i: number) => 0.25 + i * 0.12
  const lastParaEnd = paraDelay(paragraphs.length - 1) + 0.6
  const enterDelay = lastParaEnd + 0.15
  const footerDelay = enterDelay + 0.2

  return (
    <main className="relative flex min-h-[max(100dvh,600px)] flex-col justify-between bg-ink px-6 pb-4 pt-8 sm:px-12 sm:pb-8 sm:pt-12 md:px-20 lg:px-32">
      <BackgroundVideo />
      <LongPressCircle href="/apply" />

      {/* Top zone — sits above the video's middle text band */}
      <div className="relative max-w-2xl">
        <motion.header
          className="mb-6 sm:mb-8"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.05, ease }}
        >
          <h1 className="font-serif text-[13px] font-light tracking-[0.4em] text-ash uppercase">
            SOUS SOL
          </h1>
        </motion.header>

        <article>
          {paragraphs.map((para, i) => (
            <motion.p
              key={i}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: paraDelay(i), ease }}
              className={`opsz-body font-serif italic text-paper leading-[1.4] mb-3 last:mb-0 ${
                i === 0
                  ? 'text-[clamp(1.6rem,3.6vw,2.65rem)]'
                  : 'text-[clamp(1rem,1.9vw,1.35rem)]'
              }`}
            >
              {para}
            </motion.p>
          ))}
        </article>
      </div>

      {/* Bottom zone — sits below the video's subtitle band */}
      <div className="relative mt-auto pt-6">
        <motion.div
          className="flex flex-wrap items-center gap-x-8 gap-y-2 pr-20 sm:gap-x-10 sm:pr-0"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: enterDelay, ease }}
        >
          <Link
            href="/upcoming"
            className="group inline-flex min-h-11 items-center gap-3 font-sans text-[13px] font-light tracking-[0.35em] text-ash uppercase transition-colors duration-500 hover:text-spark"
          >
            <span>Events</span>
            <span
              className="inline-block transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1.5"
              aria-hidden="true"
            >
              →
            </span>
          </Link>
          <Link href="/shop" className="group inline-flex min-h-11 items-center gap-3 font-sans text-[13px] font-light tracking-[0.35em] text-ash uppercase transition-colors duration-500 hover:text-spark">
            <span>Shop</span><span aria-hidden="true" className="transition-transform duration-500 group-hover:translate-x-1.5">→</span>
          </Link>
        </motion.div>

        <motion.footer
          className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/10 pt-2 sm:pr-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: footerDelay }}
        >
          <nav className="flex flex-wrap gap-x-3.5 sm:gap-x-5 gap-y-0.5" aria-label="Legal">
            <Link
              href="/impressum"
              className="inline-flex items-center py-1.5 font-sans text-[9px] sm:text-[10px] tracking-[0.14em] sm:tracking-[0.2em] text-mist/80 uppercase transition-colors hover:text-paper"
            >
              Legal notice
            </Link>
            <Link
              href="/datenschutz"
              className="inline-flex items-center py-1.5 font-sans text-[9px] sm:text-[10px] tracking-[0.14em] sm:tracking-[0.2em] text-mist/80 uppercase transition-colors hover:text-paper"
            >
              Privacy
            </Link>
            {stravaUrl && (
              <a
                href={stravaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center py-1.5 font-sans text-[9px] sm:text-[10px] tracking-[0.14em] sm:tracking-[0.2em] text-mist/80 uppercase transition-colors hover:text-paper"
              >
                Strava
              </a>
            )}
            {instagramUrl && (
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center py-1.5 font-sans text-[9px] sm:text-[10px] tracking-[0.14em] sm:tracking-[0.2em] text-mist/80 uppercase transition-colors hover:text-paper"
              >
                Instagram
              </a>
            )}
          </nav>
          {footerCredit && (
            <span className="ml-auto font-sans text-[9px] sm:text-[10px] tracking-[0.14em] sm:tracking-[0.2em] text-mist/80 uppercase">
              {footerCredit}
            </span>
          )}
        </motion.footer>
      </div>
    </main>
  )
}
