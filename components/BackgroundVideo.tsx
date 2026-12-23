'use client'

import { useEffect, useRef, useState } from 'react'

// Pick the portrait or landscape film in JS instead of `<source media>`, which Chrome ignores
// on `<video>` and iOS Safari evaluates unreliably with `preload="none"`.
const PORTRAIT_QUERY = '(orientation: portrait)'

function filmFor(portrait: boolean) {
  return portrait
    ? { src: '/home-portrait.mp4', poster: '/home-portrait.jpg' }
    : { src: '/home.mp4', poster: '/home.jpg' }
}

export function BackgroundVideo() {
  const ref = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)

  // Rejected in iOS low power mode: the still image stays and the button offers to play.
  const play = () => {
    const video = ref.current
    if (!video) return
    const { src, poster } = filmFor(window.matchMedia(PORTRAIT_QUERY).matches)
    if (video.getAttribute('poster') !== poster) video.poster = poster
    if (video.getAttribute('src') !== src) {
      video.src = src
      video.load()
    }
    void video.play().catch(() => {})
  }

  useEffect(() => {
    const video = ref.current
    if (!video) return
    const portrait = window.matchMedia(PORTRAIT_QUERY)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const syncPoster = () => {
      const { poster } = filmFor(portrait.matches)
      if (video.getAttribute('poster') !== poster) video.poster = poster
    }

    syncPoster()
    if (!reduced) play()

    const onChange = () => {
      syncPoster()
      if (!video.getAttribute('src')) return
      const { src } = filmFor(portrait.matches)
      if (video.getAttribute('src') === src) return
      const time = video.currentTime
      const wasPlaying = !video.paused
      video.src = src
      video.load()
      if (time > 0) {
        video.addEventListener('loadedmetadata', () => { video.currentTime = Math.min(time, video.duration || time) }, { once: true })
      }
      if (wasPlaying) void video.play().catch(() => {})
    }

    portrait.addEventListener('change', onChange)
    return () => portrait.removeEventListener('change', onChange)
  }, [])

  return (
    <>
      <div className="fixed inset-0 bg-ink" aria-hidden="true">
        <video
          ref={ref}
          poster="/home.jpg"
          muted
          loop
          playsInline
          preload="none"
          tabIndex={-1}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="h-full w-full object-cover opacity-[0.34]"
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
