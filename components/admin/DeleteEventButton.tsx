'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function DeleteEventButton({ id, title }: { id: string; title: string }) {
  const router = useRouter()
  const [deleting, setDeleting] = useState(false)

  async function handleDelete(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (!confirm(`Delete “${title}”?`)) return
    setDeleting(true)
    await fetch('/api/admin/events', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    router.refresh()
  }

  return (
    <button
      onClick={handleDelete}
      disabled={deleting}
      aria-label={`Delete ${title}`}
      className="min-h-11 min-w-11 font-sans text-[12px] tracking-[0.15em] text-smoke uppercase transition-colors hover:text-spark disabled:opacity-30"
    >
      {deleting ? '...' : '×'}
    </button>
  )
}
