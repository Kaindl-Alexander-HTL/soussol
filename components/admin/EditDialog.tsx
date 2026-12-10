'use client'

import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

// The admin's Edit popup: everything about one item in a sheet, with Save inside the content.
export function EditDialog({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return
    // A popup opened from inside this one (e.g. the stock dialog) handles its own Escape.
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && document.querySelectorAll('[aria-modal="true"]').length === 1) onClose() }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-dialog-title"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto border border-white/10 bg-ink p-6 text-left sm:p-10"
            initial={{ y: 32 }}
            animate={{ y: 0 }}
            exit={{ y: 32 }}
            transition={{ type: 'spring', stiffness: 380, damping: 34 }}
          >
            <div className="mb-8 flex items-start justify-between gap-4">
              <div>
                <p className="font-sans text-[12px] tracking-[0.3em] text-mist uppercase">Edit</p>
                <h2 id="edit-dialog-title" className="mt-1 font-serif italic text-3xl text-paper">{title}</h2>
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center font-sans text-lg text-smoke hover:text-paper">✕</button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// Cancel / Save pinned to the bottom of the popup.
export function DialogFooter({ onCancel, saveLabel = 'Save', disabled, onSave }: { onCancel: () => void; saveLabel?: string; disabled?: boolean; onSave?: () => void }) {
  return (
    <div className="sticky bottom-0 -mx-6 -mb-6 mt-8 flex items-center justify-end gap-6 border-t border-white/10 bg-ink/95 px-6 py-4 backdrop-blur-sm sm:-mx-10 sm:-mb-10 sm:px-10">
      <button type="button" onClick={onCancel} className="min-h-11 font-sans text-[12px] tracking-[0.2em] text-smoke uppercase transition-colors hover:text-paper">Cancel</button>
      <button type={onSave ? 'button' : 'submit'} onClick={onSave} disabled={disabled} className="btn-primary">{saveLabel}</button>
    </div>
  )
}
