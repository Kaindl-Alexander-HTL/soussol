'use client'

import { useEffect, useRef, useState } from 'react'

// Homepage film behind the text. Started from code instead of `autoPlay`, so visitors who asked
// for reduced motion only get the still image and never download the video.
export function BackgroundVideo() {
  const ref = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)

  // Rejected in iOS low power mode: the still image stays and the button offers to play.
  const play = () => void ref.current?.play().catch(() => {})

  useEffect(() => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) play()
  }, [])

  return (
    <>
      <div className="fixed inset-0 bg-ink" aria-hidden="true">
        <video
          ref={ref}
          src="/home.mp4"
          poster="/home.jpg"
          muted
          loop
          playsInline
          preload="none"
          tabIndex={-1}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="h-full w-full object-contain opacity-[0.34] sm:object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/85 via-ink/20 to-ink/90" />
      </div>
      <button
        type="button"
        onClick={() => (playing ? ref.current?.pause() : play())}
        aria-label={playing ? 'Pause background video' : 'Play background video'}
        className="fixed right-6 bottom-6 z-10 flex h-11 w-11 items-center justify-center text-smoke transition-colors hover:text-paper focus-visible:outline-2 focus-visible:outline-paper sm:right-9"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
          {playing ? <path d="M2 1h3v12H2zM9 1h3v12H9z" /> : <path d="M3 1l10 6-10 6z" />}
        </svg>
      </button>
    </>
  )
}
