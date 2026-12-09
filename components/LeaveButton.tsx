'use client'

import { useRouter } from 'next/navigation'

// Logs the member out on this device only (other devices stay signed in).
export function LeaveButton({ className = 'btn-secondary' }: { className?: string }) {
  const router = useRouter()
  async function leave() {
    await fetch('/api/leave', { method: 'POST' })
    router.push('/')
    router.refresh()
  }
  return (
    <button type="button" onClick={leave} className={className}>
      Log out
    </button>
  )
}
