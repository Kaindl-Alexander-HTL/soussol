'use client'

import { useEffect, useRef } from 'react'
import type { WeatherKind } from '@/lib/weather'

type Particle = { x: number; y: number; r: number; speed: number; drift: number; phase: number }

// Full-screen animated sky behind the weather page, like Apple Weather: snow falls, rain streaks,
// clouds drift, the sun glows, stars twinkle at night. With reduced motion it draws one still frame.
export function WeatherBackdrop({ kind, isDay }: { kind: WeatherKind; isDay: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let width = 0
    let height = 0
    let particles: Particle[] = []
    let flash = 0
    let frame = 0

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      canvas!.width = width * dpr
      canvas!.height = height * dpr
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      const area = (width * height) / 10_000
      const count = kind === 'snow' ? area * 1.6 : kind === 'rain' || kind === 'storm' ? area * 2.2 : kind === 'clear' && !isDay ? area * 0.8 : kind === 'cloudy' || kind === 'fog' ? 7 : 0
      particles = Array.from({ length: Math.round(count) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: kind === 'cloudy' || kind === 'fog' ? 160 + Math.random() * 260 : 0.6 + Math.random() * 2,
        speed: kind === 'snow' ? 0.3 + Math.random() * 0.9 : kind === 'rain' || kind === 'storm' ? 9 + Math.random() * 7 : 0.08 + Math.random() * 0.15,
        drift: Math.random() * 2 - 1,
        phase: Math.random() * Math.PI * 2,
      }))
    }

    function draw(t: number) {
      ctx!.clearRect(0, 0, width, height)

      if (kind === 'clear' && isDay) {
        const pulse = 0.85 + Math.sin(t / 2400) * 0.15
        const glow = ctx!.createRadialGradient(width * 0.8, -40, 0, width * 0.8, -40, Math.max(width, height) * 0.7 * pulse)
        glow.addColorStop(0, 'rgba(255, 236, 200, 0.22)')
        glow.addColorStop(1, 'rgba(255, 236, 200, 0)')
        ctx!.fillStyle = glow
        ctx!.fillRect(0, 0, width, height)
      }

      for (const p of particles) {
        if (kind === 'snow') {
          p.y += p.speed
          p.x += Math.sin(t / 1400 + p.phase) * 0.4 + p.drift * 0.15
          ctx!.fillStyle = `rgba(255, 255, 255, ${0.35 + p.r * 0.15})`
          ctx!.beginPath()
          ctx!.arc(p.x, p.y, p.r, 0, Math.PI * 2)
          ctx!.fill()
        } else if (kind === 'rain' || kind === 'storm') {
          p.y += p.speed
          p.x -= p.speed * 0.12
          ctx!.strokeStyle = `rgba(200, 215, 235, ${0.12 + p.r * 0.06})`
          ctx!.lineWidth = 1
          ctx!.beginPath()
          ctx!.moveTo(p.x, p.y)
          ctx!.lineTo(p.x + p.speed * 0.12, p.y - p.speed * 1.6)
          ctx!.stroke()
        } else if (kind === 'cloudy' || kind === 'fog') {
          p.x += p.speed * (p.drift > 0 ? 1 : -1)
          const cloud = ctx!.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r)
          const alpha = kind === 'fog' ? 0.08 : 0.06
          cloud.addColorStop(0, `rgba(220, 225, 235, ${alpha})`)
          cloud.addColorStop(1, 'rgba(220, 225, 235, 0)')
          ctx!.fillStyle = cloud
          ctx!.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2)
        } else if (kind === 'clear' && !isDay) {
          const twinkle = 0.25 + (Math.sin(t / 900 + p.phase) + 1) * 0.3
          ctx!.fillStyle = `rgba(255, 255, 255, ${twinkle * 0.6})`
          ctx!.fillRect(p.x, p.y, p.r * 0.8, p.r * 0.8)
        }
        // Wrap around so the effect never runs out.
        if (p.y - p.r > height) { p.y = -p.r; p.x = Math.random() * width }
        if (p.x - p.r > width) p.x = -p.r
        if (p.x + p.r < 0) p.x = width + p.r
      }

      if (kind === 'storm') {
        if (flash <= 0 && Math.random() < 0.003) flash = 1
        if (flash > 0) {
          ctx!.fillStyle = `rgba(255, 255, 255, ${flash * 0.18})`
          ctx!.fillRect(0, 0, width, height)
          flash -= 0.06
        }
      }
    }

    function loop(t: number) {
      draw(t)
      frame = requestAnimationFrame(loop)
    }

    resize()
    window.addEventListener('resize', resize)
    if (still) draw(0)
    else frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [kind, isDay])

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-0 h-full w-full" />
}

export function WeatherIcon({ kind, isDay = true, className = 'h-6 w-6' }: { kind: WeatherKind; isDay?: boolean; className?: string }) {
  const stroke = { stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' }
  const cloud = <path d="M7 17h9.5a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 7.3 9 4 4 0 0 0 7 17Z" {...stroke} />
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {kind === 'clear' && isDay && (
        <>
          <circle cx="12" cy="12" r="4" {...stroke} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <line key={a} x1="12" y1="3" x2="12" y2="5" transform={`rotate(${a} 12 12)`} {...stroke} />
          ))}
        </>
      )}
      {kind === 'clear' && !isDay && <path d="M15 4a8 8 0 1 0 5 13A7 7 0 0 1 15 4Z" {...stroke} />}
      {kind === 'cloudy' && cloud}
      {kind === 'fog' && [8, 12, 16].map((y) => <line key={y} x1="4" y1={y} x2="20" y2={y} {...stroke} />)}
      {kind === 'rain' && (
        <>
          {cloud}
          {[9, 13, 17].map((x) => <line key={x} x1={x} y1="19.5" x2={x - 1} y2="22" {...stroke} />)}
        </>
      )}
      {kind === 'snow' && (
        <>
          {cloud}
          {[9, 13, 17].map((x) => <circle key={x} cx={x - 0.5} cy="20.5" r="0.6" fill="currentColor" />)}
        </>
      )}
      {kind === 'storm' && (
        <>
          {cloud}
          <path d="m12.5 17-2 3h3l-2 3" {...stroke} />
        </>
      )}
    </svg>
  )
}
