'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { errorMessage } from '@/lib/form-error'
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

export function ProductEditor({ product }: { product: EditableProduct }) {
  const { call, error, setError, loading, setLoading, router } = useApi()
  const fileRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(product.name)
  const [description, setDescription] = useState(product.description ?? '')
  const [price, setPrice] = useState((product.price_cents / 100).toFixed(2).replace('.', ','))
  const [sortOrder, setSortOrder] = useState(String(product.sort_order))
  const [label, setLabel] = useState('')
  const [stock, setStock] = useState('')

  const patch = (updates: object) => call('/api/admin/shop/products', 'PATCH', { id: product.id, ...updates })

  async function upload(files: FileList | null) {
    if (!files?.length) return
    setLoading(true)
    setError('')
    const { paths, error: uploadError } = await uploadImages(files)
    setLoading(false)
    if (uploadError) setError(uploadError)
    if (paths.length) await patch({ images: [...product.images, ...paths] })
    if (fileRef.current) fileRef.current.value = ''
  }

  function moveImage(index: number, delta: number) {
    const paths = [...product.images]
    const [moved] = paths.splice(index, 1)
    paths.splice(index + delta, 0, moved)
    return patch({ images: paths })
  }

  async function remove() {
    if (!confirm(`Delete “${product.name}”?`)) return
    if (await call('/api/admin/shop/products', 'DELETE', { id: product.id })) router.push('/admin/shop')
  }

  async function addVariant(size = label) {
    const count = stock.trim() === '' ? null : parseCount(stock)
    if (stock.trim() !== '' && count === null) return setError('Stock must be a whole number (or empty for unlimited).')
    const ok = await call('/api/admin/shop/variants', 'POST', { product_id: product.id, label: size, stock: count })
    if (ok) { setLabel(''); setStock('') }
  }

  async function editStock(variantId: string, current: number | null) {
    const value = prompt('Total stock (empty = unlimited):', current === null ? '' : String(current))
    if (value === null) return
    const count = value.trim() === '' ? null : parseCount(value)
    if (value.trim() !== '' && count === null) return setError('Stock must be a whole number (or empty for unlimited).')
    await call('/api/admin/shop/variants', 'PATCH', { id: variantId, stock: count })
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
        <button
          type="button"
          disabled={loading || !name || parseEuro(price) === null || !!priceError(price)}
          onClick={() => patch({ name, description: description.trim() || null, price_cents: parseEuro(price), sort_order: Number(sortOrder) || 0 })}
          className="self-start btn-primary"
        >
          Save
        </button>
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
      </section>

      <section>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-sans text-[12px] tracking-[0.3em] text-mist uppercase">Photos ({product.images.length})</h2>
          <button type="button" onClick={() => fileRef.current?.click()} disabled={loading} className="btn-secondary">+ Upload photos</button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(e) => upload(e.target.files)} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          {product.imageUrls.map((url, i) => (
            <div key={product.images[i]} className="group relative aspect-square bg-white/[0.03]">
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs */}
              <img src={url} alt="" className="h-full w-full object-cover" />
              <button type="button" disabled={loading} onClick={() => patch({ images: product.images.filter((_, j) => j !== i) })} className={removeXClass} aria-label={`Remove photo ${i + 1}`}>✕</button>
              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/60 px-2 py-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                <button type="button" disabled={loading || i === 0} onClick={() => moveImage(i, -1)} className={actionClass} aria-label="Move left">←</button>
                <button type="button" disabled={loading || i === product.images.length - 1} onClick={() => moveImage(i, 1)} className={actionClass} aria-label="Move right">→</button>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-3 font-sans text-[13px] text-mist">The first photo shows in the wardrobe.</p>
      </section>

      <section>
        <h2 className="mb-5 font-sans text-[12px] tracking-[0.3em] text-mist uppercase">Sizes ({product.variants.length})</h2>
        <div className="mb-6 flex flex-col divide-y divide-white/5">
          {product.variants.map((variant) => (
            <div key={variant.id} className="flex flex-wrap items-center gap-4 py-3">
              <span className={`flex-1 font-sans text-sm ${variant.is_active ? 'text-ash' : 'text-white/50 line-through'}`}>{variant.label}</span>
              <span className="font-sans text-[13px] text-mist">
                {variant.stock === null ? 'unlimited' : `${variant.remaining} of ${variant.stock} left`}
              </span>
              <button type="button" disabled={loading} onClick={() => editStock(variant.id, variant.stock)} className={actionClass}>Stock</button>
              <button type="button" disabled={loading} onClick={() => call('/api/admin/shop/variants', 'PATCH', { id: variant.id, is_active: !variant.is_active })} className={actionClass}>
                {variant.is_active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          ))}
        </div>
        <p className="mb-3 font-sans text-[13px] text-mist">Tap a size to add it (stock from the field below, empty = unlimited):</p>
        <div className="mb-6 flex flex-wrap gap-2">
          {SIZE_PRESETS.filter((size) => !product.variants.some((v) => v.label.toLowerCase() === size.toLowerCase())).map((size) => (
            <button
              key={size}
              type="button"
              disabled={loading}
              onClick={() => addVariant(size)}
              className="min-h-11 min-w-11 border border-white/20 px-3 font-sans text-sm text-ash transition-colors hover:border-paper hover:text-paper disabled:opacity-40"
            >
              + {size}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Other size (e.g. 42, XXS)" className={inputClass} />
          <input value={stock} onChange={(e) => setStock(e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="Stock (empty = unlimited)" className={inputClass} />
        </div>
        <button type="button" onClick={() => addVariant()} disabled={loading || !label} className="mt-5 btn-secondary">+ Add size</button>
      </section>

      {error && <p role="alert" className="font-sans text-[13px] text-white/50">{error}</p>}

      <button type="button" onClick={remove} disabled={loading} className="self-start font-sans text-[12px] tracking-[0.2em] text-white/50 uppercase hover:text-white/60 disabled:opacity-30">
        Delete product
      </button>
    </div>
  )
}
