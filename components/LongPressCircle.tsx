'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

const HOLD_MS = 1600 // Halten: Paper-Kreis wächst, bis die Seite voll ist
const INK_MS = 600 // danach: Ink flutet über das Paper
const HOLD_ON_INK_MS = 1050 // Ink voll → „SOUS SOL" erscheint kurz → dann Navigation
const RETRACT_MS = 520 // Backziehen bei frühem Loslassen

type Phase = 'idle' | 'holding' | 'inking'

// Kreis rechts oben mit „SOUS SOL" als Kreis-Schrift. Gedrückt halten → ein heller
// Paper-Kreis expandiert sichtbar von rechts oben über die ganze Seite, gekoppelt an
// die Haltedauer. Ist die Seite voll: Ink flutet zurück, kurze Pause, dann /apply.
// Früh loslassen → der Kreis zieht sich zurück.
export function LongPressCircle({ href = '/apply' }: { href?: string }) {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>('idle')
  const btnRef = useRef<HTMLButtonElement>(null)
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const navTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (holdTimer.current) clearTimeout(holdTimer.current)
      if (navTimer.current) clearTimeout(navTimer.current)
    }
  }, [])

  // iOS WebKit still triggers native long-press text selection (blue full-screen highlight)
  // unless touchstart is cancelled in a non-passive listener on the button itself.
  useEffect(() => {
    const el = btnRef.current
    if (!el) return
    const stopTouch = (event: TouchEvent) => { event.preventDefault() }
    el.addEventListener('touchstart', stopTouch, { passive: false })
    return () => el.removeEventListener('touchstart', stopTouch)
  }, [])

  const active = phase !== 'idle'

  useEffect(() => {
    if (!active) return
    const root = document.documentElement
    const stopSelect = (event: Event) => event.preventDefault()
    root.classList.add('no-touch-selection')
    window.getSelection()?.removeAllRanges()
    document.addEventListener('selectstart', stopSelect)
    return () => {
      root.classList.remove('no-touch-selection')
      document.removeEventListener('selectstart', stopSelect)
    }
  }, [active])

  function begin(event: React.PointerEvent<HTMLButtonElement>) {
    if (phase === 'inking') return
    event.preventDefault()
    window.getSelection()?.removeAllRanges()
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch {}
    // Warm the target while the user holds, so the ink screen doesn't wait on the server.
    router.prefetch(href)
    setPhase('holding')
    if (holdTimer.current) clearTimeout(holdTimer.current)
    holdTimer.current = setTimeout(() => {
      setPhase('inking')
      navTimer.current = setTimeout(() => router.push(href), INK_MS + HOLD_ON_INK_MS)
    }, HOLD_MS)
  }

  function cancel() {
    if (phase !== 'holding') return
    if (holdTimer.current) {
      clearTimeout(holdTimer.current)
      holdTimer.current = null
    }
    setPhase('idle')
  }

  // Radius 300px * scale 9 = 2700px — covers every viewport up to 4K using GPU transform instead of clip-path repaint.
  // Anchored to the button's center: bottom-right thumb zone on phones, top-right on desktop.
  const circlePos = 'absolute right-14 bottom-[5.25rem] -mr-[300px] -mb-[300px] h-[600px] w-[600px] rounded-full will-change-transform sm:bottom-auto sm:top-[4.25rem] sm:right-[4.25rem] sm:mb-0 sm:-mt-[300px]'

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label="Hold to apply"
        onPointerDown={begin}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onContextMenu={(event) => event.preventDefault()}
        className={`no-touch-selection group fixed right-6 bottom-[3.25rem] z-50 flex h-16 w-16 items-center justify-center rounded-full outline-none transition-colors duration-300 sm:bottom-auto sm:right-9 sm:top-9 ${
          active ? 'text-ink' : 'text-paper'
        }`}
        style={{ touchAction: 'none', WebkitTapHighlightColor: 'transparent' }}
      >
        {/* Skalierung beim Halten (getrennt von der Rotation) */}
        <span
          className="block will-change-transform"
          style={{
            transform: `scale3d(${phase === 'holding' ? 1.08 : 1}, ${phase === 'holding' ? 1.08 : 1}, 1)`,
            transition: 'transform 600ms cubic-bezier(0.16,1,0.3,1)',
          }}
        >
          {/* rotierender Kreis mit SOUS-SOL-Schrift — als GPU-Layer gecacht */}
          <span
            className="block will-change-transform motion-reduce:animate-none"
            style={{
              animation: `sous-spin ${phase === 'holding' ? '4s' : '16s'} linear infinite`,
              transform: 'translateZ(0)',
            }}
          >
            <svg width="64" height="64" viewBox="0 0 64 64" className="block">
              <defs>
                <path id="sous-ring" d="M 6 32 A 26 26 0 1 1 58 32 A 26 26 0 1 1 6 32" fill="none" />
              </defs>
              {/* dicker, deutlicher Ring */}
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.45"
                strokeWidth="2"
                className="transition-[stroke-opacity] duration-500 group-hover:[stroke-opacity:0.85]"
              />
              {/* SOUS SOL als Kreis-Schrift */}
              <text
                fill="currentColor"
                style={{ fontFamily: 'var(--font-sans)', fontSize: '7px', letterSpacing: '2.5px', textTransform: 'uppercase' }}
              >
                <textPath href="#sous-ring" startOffset="0%">
                  SOUS SOL · SOUS SOL ·
                </textPath>
              </text>
            </svg>
          </span>
        </span>

        {/* Mittelpunkt — atmet in Ruhe, folgt der Ringfarbe */}
        <span
          aria-hidden
          className="absolute left-1/2 top-1/2 h-[3px] w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-current"
          style={{ animation: phase === 'idle' ? 'sous-breathe 3.2s ease-in-out infinite' : undefined }}
        />
      </button>

      {/* Paper + Ink Kreise: GPU-composited scale in overflow-hidden wrapper (kein clip-path repaint, kein Overflow) */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[44] overflow-hidden">
        <div
          className={`${circlePos} bg-paper`}
          style={{
            transform: active ? 'scale3d(9, 9, 1)' : 'scale3d(0, 0, 1)',
            transition:
              phase === 'holding'
                ? `transform ${HOLD_MS}ms linear`
                : phase === 'idle'
                  ? `transform ${RETRACT_MS}ms cubic-bezier(0.83,0,0.17,1)`
                  : 'none',
          }}
        />
        <div
          className={`${circlePos} bg-ink`}
          style={{
            transform: phase === 'inking' ? 'scale3d(9, 9, 1)' : 'scale3d(0, 0, 1)',
            transition: phase === 'inking' ? `transform ${INK_MS}ms cubic-bezier(0.83,0,0.17,1)` : 'none',
          }}
        />
      </div>

      {/* „SOUS SOL" — erscheint kurz, sobald das Ink die Seite voll bedeckt */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[47] flex items-center justify-center"
        style={{
          opacity: phase === 'inking' ? 1 : 0,
          transition: phase === 'inking' ? `opacity 500ms ease ${INK_MS - 150}ms` : 'opacity 200ms ease',
        }}
      >
        <span className="font-serif text-[13px] tracking-[0.55em] text-paper uppercase">SOUS SOL</span>
      </div>

      <style>{`
        @keyframes sous-breathe { 0%,100% { opacity: 0.5 } 50% { opacity: 1 } }
        @keyframes sous-spin { from { transform: rotate(0deg) translateZ(0) } to { transform: rotate(360deg) translateZ(0) } }
      `}</style>
    </>
  )
}
