'use client'

import { useRouter } from 'next/navigation'

export function BackButton({
  fallback = '/',
  label = 'Back',
  className = '',
}: {
  fallback?: string
  label?: string
  className?: string
}) {
  const router = useRouter()

  function goBack() {
    const sameOriginReferrer = !document.referrer || document.referrer.startsWith(window.location.origin)
    if (window.history.length > 1 && sameOriginReferrer) {
      router.back()
    } else {
      router.push(fallback)
    }
  }

  return (
    <button
      type="button"
      onClick={goBack}
      className={`group inline-flex min-h-11 items-center gap-2 font-sans text-[12px] tracking-[0.25em] text-smoke uppercase transition-colors hover:text-paper ${className}`}
    >
      <span aria-hidden="true" className="inline-block transition-transform duration-300 group-hover:-translate-x-1">←</span>
      <span>{label}</span>
    </button>
  )
}
