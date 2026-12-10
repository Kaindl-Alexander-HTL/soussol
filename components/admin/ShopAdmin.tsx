'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { errorMessage } from '@/lib/form-error'
import { AnimatePresence, motion } from 'framer-motion'
import { isSoldOut } from '@/lib/shop'
import { parseCount, parseEuro, priceError, priceInput } from '@/lib/money'
import type { ProductStatus } from '@/lib/types'

type EditableProduct = {
  id: string
  name: string
  description: string | null
  price_cents: number
  status: ProductStatus
  sort_order: number
  images: string[]
  imageUrls: string[]
  model_images: string[]
  modelImageUrls: string[]
  variants: Array<{ id: string; label: string; stock: number | null; is_active: boolean; remaining: number | null }>
}

const SIZE_PRESETS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'One Size']

const STATUS_OPTIONS: Array<{ value: ProductStatus; label: string; hint: string }> = [
  { value: 'draft', label: 'Draft', hint: 'hidden' },
  { value: 'teaser', label: 'Teaser', hint: 'pixelated with a lock, not for sale' },
  { value: 'live', label: 'Live', hint: 'for sale' },
  { value: 'sold_out', label: 'Sold out', hint: 'visible, not for sale' },
]

const inputClass = 'w-full border-b border-white/30 bg-transparent py-2 font-sans text-sm text-spark outline-none focus:border-white/35'
const actionClass = 'font-sans text-[12px] tracking-[0.2em] text-smoke uppercase hover:text-spark disabled:opacity-30'

// Always-visible remove button in a photo's top-left corner (no hover needed on touch).
const removeXClass = 'absolute top-1.5 left-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-ink/80 font-sans text-sm leading-none text-spark ring-1 ring-white/30 hover:bg-ink disabled:opacity-30'

// Uploads in order; stops at the first failure and returns what made it so far.
async function uploadImages(files: FileList | File[]): Promise<{ paths: string[]; error: string }> {
  const paths: string[] = []
  for (const file of Array.from(files)) {
    const fd = new FormData()
    fd.append('file', file)
    const response = await fetch('/api/admin/upload', { method: 'POST', body: fd })
    const json = await response.json().catch(() => ({}))
    if (!response.ok) return { paths, error: errorMessage(json.error, 'Upload fehlgeschlagen.') }
    paths.push(json.path)
  }
  return { paths, error: '' }
}

function useApi() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function call(url: string, method: string, payload: object) {
    setLoading(true)
    setError('')
    const response = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    const json = await response.json().catch(() => ({}))
    setLoading(false)
    if (!response.ok) {
      setError(errorMessage(json.error, 'Could not save.'))
      return null
    }
    router.refresh()
    return json
  }

  return { call, error, setError, loading, setLoading, router }
}

export function NewProductForm() {
  const { call, error, setError, loading, setLoading, router } = useApi()
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [files, setFiles] = useState<File[]>([])
  // Local previews of the chosen files; revoked when the selection changes or the form unmounts.
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files])
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews])

  async function create() {
    // Upload first: a failed upload leaves no half-created product behind.
    setLoading(true)
    setError('')
    const { paths, error: uploadError } = await uploadImages(files)
    setLoading(false)
    if (uploadError) return setError(uploadError)
    const product = await call('/api/admin/shop/products', 'POST', { name, price_cents: parseEuro(price), images: paths })
    if (product?.id) router.push(`/admin/shop/${product.id}`)
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-4">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Product name" className={inputClass} />
        <input value={price} onChange={(e) => setPrice(priceInput(e.target.value))} placeholder="Price in €" inputMode="decimal" aria-invalid={!!priceError(price)} className={inputClass} />
      </div>
      {priceError(price) && <p role="alert" className="mt-2 font-sans text-[13px] text-spark">{priceError(price)}</p>}
      <label className="mt-5 flex cursor-pointer items-center gap-3 font-sans text-[13px] text-mist">
        <span className="btn-secondary">+ Choose photos</span>
        <span>{files.length ? `${files.length} photo${files.length === 1 ? '' : 's'} — the first one shows in the wardrobe` : 'optional, max. 12'}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(e) => {
          const chosen = Array.from(e.target.files ?? [])
          setFiles((current) => [...current, ...chosen].slice(0, 12))
          e.target.value = ''
        }} />
      </label>
      {previews.length > 0 && (
        <div className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-6">
          {previews.map((url, i) => (
            <div key={url} className="group relative aspect-square bg-white/[0.03]">
              {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
              <img src={url} alt={files[i]?.name ?? ''} className="h-full w-full object-cover" />
              <button type="button" disabled={loading} onClick={() => setFiles((current) => current.filter((_, j) => j !== i))} className={removeXClass} aria-label={`Remove ${files[i]?.name ?? 'photo'}`}>✕</button>
            </div>
          ))}
        </div>
      )}
      {error && <p role="alert" className="mt-4 font-sans text-[13px] text-white/50">{error}</p>}
      <button type="button" onClick={create} disabled={loading || !name || parseEuro(price) === null || !!priceError(price)} className="mt-6 btn-primary">
        {loading ? '…' : '+ Add product'}
      </button>
    </div>
  )
}

export function PickupButton({ orderId, pickedUp }: { orderId: string; pickedUp: boolean }) {
  const { call, error, loading } = useApi()
  return (
    <span className="flex flex-col items-end">
      <button type="button" disabled={loading} onClick={() => call('/api/admin/shop/orders', 'PATCH', { id: orderId, picked_up: !pickedUp })} className={actionClass}>
        {pickedUp ? 'Undo' : 'Picked up ✓'}
      </button>
      {error && <span role="alert" className="mt-1 font-sans text-[12px] text-white/50">{error}</span>}
    </span>
  )
}

// onClose: shown inside the Edit popup — Save closes it, and a deleted product closes it too.
export function ProductEditor({ product, onClose }: { product: EditableProduct; onClose?: () => void }) {
  const { call, error, setError, loading, setLoading, router } = useApi()
  const [name, setName] = useState(product.name)
  const [description, setDescription] = useState(product.description ?? '')
  const [price, setPrice] = useState((product.price_cents / 100).toFixed(2).replace('.', ','))
  const [sortOrder, setSortOrder] = useState(String(product.sort_order))
  const [label, setLabel] = useState('')
  // Stock popup: adding a new size, or changing the stock of an existing one.
  const [stockFor, setStockFor] = useState<{ size: string; variantId?: string; current: number | null } | null>(null)

  const patch = (updates: object) => call('/api/admin/shop/products', 'PATCH', { id: product.id, ...updates })
  const canSave = !loading && !!name && parseEuro(price) !== null && !priceError(price)
  async function save() {
    const ok = await patch({ name, description: description.trim() || null, price_cents: parseEuro(price), sort_order: Number(sortOrder) || 0 })
    if (ok && onClose) onClose()
  }

  async function remove() {
    if (!confirm(`Delete “${product.name}”?`)) return
    if (await call('/api/admin/shop/products', 'DELETE', { id: product.id })) {
      if (onClose) onClose()
      else router.push('/admin/shop')
    }
  }

  async function saveStock(count: number | null) {
    if (!stockFor) return
    const ok = stockFor.variantId
      ? await call('/api/admin/shop/variants', 'PATCH', { id: stockFor.variantId, stock: count })
      : await call('/api/admin/shop/variants', 'POST', { product_id: product.id, label: stockFor.size, stock: count })
    if (ok) {
      if (!stockFor.variantId) setLabel('')
      setStockFor(null)
    }
  }

  return (
    <div className="flex flex-col gap-14">
      <section className="flex flex-col gap-5">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className={inputClass} />
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" rows={3} className={inputClass} />
        <div className="grid grid-cols-2 gap-4">
          <input value={price} onChange={(e) => setPrice(priceInput(e.target.value))} placeholder="Price in €" inputMode="decimal" aria-invalid={!!priceError(price)} className={inputClass} />
          <input value={sortOrder} onChange={(e) => setSortOrder(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="Order" title="Order in the wardrobe (lower = first)" className={inputClass} />
        </div>
        {!onClose && (
          <button type="button" disabled={!canSave} onClick={save} className="self-start btn-primary">
            Save
          </button>
        )}
        {priceError(price) && <p role="alert" className="font-sans text-[13px] text-spark">{priceError(price)}</p>}
      </section>

      <section>
        <h2 className="mb-5 font-sans text-[12px] tracking-[0.3em] text-mist uppercase">Status</h2>
        <div className="flex flex-col gap-2">
          {STATUS_OPTIONS.map((option) => (
            <label key={option.value} className="flex cursor-pointer items-center gap-3 font-sans text-sm text-ash">
              <input type="radio" name="status" checked={product.status === option.value} disabled={loading} onChange={() => patch({ status: option.value })} />
              {option.label} <span className="text-[13px] text-mist">— {option.hint}</span>
            </label>
          ))}
        </div>
        {product.status === 'live' && isSoldOut(product.status, product.variants) && (
          <p role="status" className="mt-4 border border-white/10 px-4 py-3 font-sans text-[13px] text-ash">
            Members see this piece as <span className="text-paper">sold out</span> — every size is gone. Add stock below and it is for sale again on its own.
          </p>
        )}
      </section>

      <PhotoSection
        title="Product photos"
        hint="The first photo hangs on the rail. Shown first when a piece is opened."
        paths={product.images}
        urls={product.imageUrls}
        loading={loading}
        setLoading={setLoading}
        setError={setError}
        save={(paths) => patch({ images: paths })}
      />

      <PhotoSection
        title="Model photos"
        hint="The piece being worn. Shown after the product photos when a member opens it."
        paths={product.model_images}
        urls={product.modelImageUrls}
        loading={loading}
        setLoading={setLoading}
        setError={setError}
        save={(paths) => patch({ model_images: paths })}
      />

      <section>
        <h2 className="mb-5 font-sans text-[12px] tracking-[0.3em] text-mist uppercase">Sizes ({product.variants.length})</h2>
        <div className="mb-6 flex flex-col divide-y divide-white/5">
          {product.variants.map((variant) => (
            <div key={variant.id} className="flex flex-wrap items-center gap-4 py-3">
              <span className={`flex-1 font-sans text-sm ${variant.is_active ? 'text-ash' : 'text-white/50 line-through'}`}>{variant.label}</span>
              <span className="font-sans text-[13px] text-mist">
                {variant.stock === null ? 'unlimited' : `${variant.remaining} of ${variant.stock} left`}
              </span>
              <button type="button" disabled={loading} onClick={() => setStockFor({ size: variant.label, variantId: variant.id, current: variant.stock })} className={actionClass}>Stock</button>
              <button type="button" disabled={loading} onClick={() => call('/api/admin/shop/variants', 'PATCH', { id: variant.id, is_active: !variant.is_active })} className={actionClass}>
                {variant.is_active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          ))}
        </div>
        <p className="mb-3 font-sans text-[13px] text-mist">Add a size:</p>
        <div className="mb-6 flex flex-wrap gap-2">
          {SIZE_PRESETS.filter((size) => !product.variants.some((v) => v.label.toLowerCase() === size.toLowerCase())).map((size) => (
            <button
              key={size}
              type="button"
              disabled={loading}
              onClick={() => setStockFor({ size, current: null })}
              className="min-h-11 min-w-11 border border-white/20 px-3 font-sans text-sm text-ash transition-colors hover:border-paper hover:text-paper disabled:opacity-40"
            >
              + {size}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (label.trim()) setStockFor({ size: label.trim(), current: null }) }} className="flex items-end gap-4">
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Other size (e.g. 42, XXS)" className={inputClass} />
          <button type="submit" disabled={loading || !label.trim()} className="shrink-0 btn-secondary">+ Add</button>
        </form>
      </section>

      {error && <p role="alert" className="font-sans text-[13px] text-white/50">{error}</p>}

      <StockDialog request={stockFor} loading={loading} onCancel={() => setStockFor(null)} onSave={saveStock} />

      <button type="button" onClick={remove} disabled={loading} className="self-start font-sans text-[12px] tracking-[0.2em] text-white/50 uppercase hover:text-white/60 disabled:opacity-30">
        Delete product
      </button>

      {onClose && (
        <div className="sticky bottom-0 -mx-6 -mb-6 flex items-center justify-end gap-6 border-t border-white/10 bg-ink/95 px-6 py-4 backdrop-blur-sm sm:-mx-10 sm:-mb-10 sm:px-10">
          <button type="button" onClick={onClose} className={actionClass}>Cancel</button>
          <button type="button" disabled={!canSave} onClick={save} className="btn-primary">{loading ? '…' : 'Save'}</button>
        </div>
      )}
    </div>
  )
}

function PhotoSection({ title, hint, paths, urls, loading, setLoading, setError, save }: {
  title: string
  hint: string
  paths: string[]
  urls: string[]
  loading: boolean
  setLoading: (v: boolean) => void
  setError: (v: string) => void
  save: (paths: string[]) => Promise<unknown>
}) {
  const fileRef = useRef<HTMLInputElement>(null)

  async function upload(files: FileList | null) {
    if (!files?.length) return
    setLoading(true)
    setError('')
    const { paths: added, error: uploadError } = await uploadImages(files)
    setLoading(false)
    if (uploadError) setError(uploadError)
    if (added.length) await save([...paths, ...added])
    if (fileRef.current) fileRef.current.value = ''
  }

  function move(index: number, delta: number) {
    const next = [...paths]
    const [moved] = next.splice(index, 1)
    next.splice(index + delta, 0, moved)
    return save(next)
  }

  return (
    <section>
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 className="font-sans text-[12px] tracking-[0.3em] text-mist uppercase">{title} ({paths.length})</h2>
        <button type="button" onClick={() => fileRef.current?.click()} disabled={loading || paths.length >= 12} className="btn-secondary">+ Upload</button>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(e) => upload(e.target.files)} />
      </div>
      {urls.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {urls.map((url, i) => (
            <div key={paths[i]} className="group relative aspect-square bg-white/[0.03]">
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs */}
              <img src={url} alt="" className="h-full w-full object-cover" />
              <button type="button" disabled={loading} onClick={() => save(paths.filter((_, j) => j !== i))} className={removeXClass} aria-label={`Remove photo ${i + 1}`}>✕</button>
              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/60 px-2 py-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                <button type="button" disabled={loading || i === 0} onClick={() => move(i, -1)} className={actionClass} aria-label="Move left">←</button>
                <button type="button" disabled={loading || i === paths.length - 1} onClick={() => move(i, 1)} className={actionClass} aria-label="Move right">→</button>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 font-sans text-[13px] text-mist">{hint}</p>
    </section>
  )
}

const QUICK_STOCK = [1, 5, 10, 20, 50]

// "How many?" right after picking a size — quick picks, a number field, or unlimited.
function StockDialog({ request, loading, onCancel, onSave }: {
  request: { size: string; variantId?: string; current: number | null } | null
  loading: boolean
  onCancel: () => void
  onSave: (count: number | null) => void
}) {
  const [value, setValue] = useState('')
  const [lastRequest, setLastRequest] = useState(request)
  if (request !== lastRequest) {
    setLastRequest(request)
    setValue(request?.current == null ? '' : String(request.current))
  }

  useEffect(() => {
    if (!request) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [request, onCancel])

  const count = value.trim() === '' ? null : parseCount(value)
  const invalid = value.trim() !== '' && count === null

  return (
    <AnimatePresence>
      {request && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onCancel}
        >
          <motion.form
            role="dialog"
            aria-modal="true"
            aria-labelledby="stock-dialog-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => { e.preventDefault(); if (!invalid) onSave(count) }}
            className="w-full max-w-sm border border-white/10 bg-ink p-6"
            initial={{ y: 24, scale: 0.97 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 24, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
          >
            <p className="font-sans text-[12px] tracking-[0.3em] text-mist uppercase">{request.variantId ? 'Change stock' : 'New size'}</p>
            <h2 id="stock-dialog-title" className="mt-2 font-serif italic text-3xl text-paper">How many {request.size}?</h2>

            <div className="mt-6 flex flex-wrap gap-2">
              {QUICK_STOCK.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setValue(String(n))}
                  aria-pressed={value === String(n)}
                  className={`min-h-11 min-w-11 border px-3 font-sans text-sm transition-colors ${value === String(n) ? 'border-paper bg-paper text-ink' : 'border-white/20 text-ash hover:border-paper'}`}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setValue('')}
                aria-pressed={value === ''}
                className={`min-h-11 border px-3 font-sans text-sm transition-colors ${value === '' ? 'border-paper bg-paper text-ink' : 'border-white/20 text-ash hover:border-paper'}`}
              >
                Unlimited
              </button>
            </div>

            <label htmlFor="stock-count" className="mt-6 block font-sans text-[12px] tracking-[0.25em] text-mist uppercase">Or type a number</label>
            <input
              id="stock-count"
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ''))}
              inputMode="numeric"
              autoFocus
              placeholder="empty = unlimited"
              className={inputClass}
            />
            {invalid && <p role="alert" className="mt-2 font-sans text-[13px] text-spark">Whole numbers only.</p>}

            <div className="mt-8 flex items-center justify-between gap-4">
              <button type="button" onClick={onCancel} className={actionClass}>Cancel</button>
              <button type="submit" disabled={loading || invalid} className="btn-primary">
                {loading ? '…' : request.variantId ? 'Save' : `Add ${request.size}`}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = { draft: 'Draft', teaser: 'Teaser', live: 'Live', sold_out: 'Sold out' }

// Product rows with an Edit button; editing happens in a popup on top of the list.
export function ProductList({ products }: { products: EditableProduct[] }) {
  const [editingId, setEditingId] = useState<string | null>(null)
  // Looked up by id so the popup shows fresh data after each save (router.refresh).
  const editing = products.find((p) => p.id === editingId) ?? null

  useEffect(() => {
    if (!editing) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('[aria-labelledby="stock-dialog-title"]')) setEditingId(null) }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [editing])

  return (
    <>
      <div className="mb-8 flex flex-col divide-y divide-white/5">
        {products.length === 0 && <p className="py-3 font-sans text-sm text-mist">No products yet.</p>}
        {products.map((product) => {
          const left = product.variants.some((v) => v.remaining === null)
            ? '∞'
            : product.variants.reduce((sum, v) => sum + (v.is_active ? v.remaining ?? 0 : 0), 0)
          return (
            <div key={product.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
              {product.imageUrls[0] ? (
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs
                <img src={product.imageUrls[0]} alt="" className="h-12 w-10 shrink-0 object-cover ring-1 ring-white/10" />
              ) : <span className="h-12 w-10 shrink-0 bg-white/[0.04] ring-1 ring-white/10" />}
              <span className="min-w-0 flex-1 font-sans text-sm text-ash">{product.name}</span>
              <span className="font-sans text-[13px] text-mist">{(product.price_cents / 100).toFixed(2).replace('.', ',')} € · {product.variants.length} sizes · {left} left</span>
              <span className="font-sans text-[12px] tracking-[0.2em] text-mist uppercase">
                {product.status === 'live' && isSoldOut(product.status, product.variants) ? 'Sold out · auto' : PRODUCT_STATUS_LABELS[product.status]}
              </span>
              <button type="button" onClick={() => setEditingId(product.id)} className="inline-flex min-h-11 items-center border border-white/20 px-4 font-sans text-[12px] tracking-[0.2em] text-ash uppercase transition-colors hover:border-paper hover:text-paper">
                Edit
              </button>
            </div>
          )
        })}
      </div>

      <AnimatePresence>
        {editing && (
          <motion.div
            className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 sm:items-center sm:p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setEditingId(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-product-title"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[92vh] w-full max-w-3xl overflow-y-auto border border-white/10 bg-ink p-6 sm:p-10"
              initial={{ y: 32 }}
              animate={{ y: 0 }}
              exit={{ y: 32 }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
            >
              <div className="mb-8 flex items-start justify-between gap-4">
                <div>
                  <p className="font-sans text-[12px] tracking-[0.3em] text-mist uppercase">Edit</p>
                  <h2 id="edit-product-title" className="mt-1 font-serif italic text-3xl text-paper">{editing.name}</h2>
                </div>
                <button type="button" onClick={() => setEditingId(null)} aria-label="Close" className="flex h-11 w-11 items-center justify-center font-sans text-lg text-smoke hover:text-paper">✕</button>
              </div>
              <ProductEditor key={editing.id} product={editing} onClose={() => setEditingId(null)} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
