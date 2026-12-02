'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Image from 'next/image'
import { errorMessage } from '@/lib/form-error'
import type { ProductStatus } from '@/lib/types'

type Variant = { id: string; label: string; is_active: boolean; remaining: number | null }
type Product = {
  id: string
  name: string
  description: string | null
  price_cents: number
  status: ProductStatus
  imageUrls: string[]
  variants: Variant[]
}
type CartLine = { variantId: string; quantity: number }

const CART_KEY = 'soussol-cart'
const MAX_PER_LINE = 10

function euro(cents: number) {
  return `${(cents / 100).toFixed(2).replace('.', ',')} €`
}

function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect x="3" y="7" width="10" height="7" rx="1" stroke="currentColor" strokeWidth="1.2" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  )
}

function CartIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3h2l2.4 12h11.2L21 7H6" />
      <circle cx="9" cy="20" r="1" />
      <circle cx="18" cy="20" r="1" />
    </svg>
  )
}

export function ShopView({ products, notice }: { products: Product[]; notice: 'success' | 'cancelled' | null }) {
  const variants = new Map(
    products.flatMap((product) => product.variants.map((variant) => [variant.id, { product, variant }] as const)),
  )
  const [cart, setCart] = useState<CartLine[]>([])
  const [loaded, setLoaded] = useState(false)
  const [openProduct, setOpenProduct] = useState<Product | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [error, setError] = useState('')
  const [paying, setPaying] = useState(false)

  // Cart survives a cancelled Stripe checkout; after a successful one it is cleared.
  useEffect(() => {
    if (notice === 'success') {
      localStorage.removeItem(CART_KEY)
    } else {
      try {
        const stored = JSON.parse(localStorage.getItem(CART_KEY) ?? '[]') as CartLine[]
        // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
        setCart(stored.filter((line) => variants.has(line.variantId)))
      } catch {
        localStorage.removeItem(CART_KEY)
      }
    }
    setLoaded(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, [])

  useEffect(() => {
    if (loaded) localStorage.setItem(CART_KEY, JSON.stringify(cart))
  }, [cart, loaded])

  const count = cart.reduce((sum, line) => sum + line.quantity, 0)
  const total = cart.reduce((sum, line) => sum + line.quantity * (variants.get(line.variantId)?.product.price_cents ?? 0), 0)

  function limitFor(variantId: string) {
    const remaining = variants.get(variantId)?.variant.remaining
    return Math.min(MAX_PER_LINE, remaining ?? MAX_PER_LINE)
  }

  function setQuantity(variantId: string, quantity: number) {
    setError('')
    setCart((lines) => {
      const capped = Math.max(0, Math.min(quantity, limitFor(variantId)))
      const next = lines.some((line) => line.variantId === variantId)
        ? lines.map((line) => (line.variantId === variantId ? { variantId, quantity: capped } : line))
        : [...lines, { variantId, quantity: capped }]
      return next.filter((line) => line.quantity > 0)
    })
  }

  function quantityOf(variantId: string) {
    return cart.find((line) => line.variantId === variantId)?.quantity ?? 0
  }

  async function checkout() {
    setPaying(true)
    setError('')
    const response = await fetch('/api/shop/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: cart.map((line) => ({ variant_id: line.variantId, quantity: line.quantity })) }),
    })
    const json = await response.json().catch(() => ({}))
    if (!response.ok || typeof json.url !== 'string') {
      setError(errorMessage(json.error, 'Could not start checkout.'))
      setPaying(false)
      return
    }
    window.location.assign(json.url)
  }

  return (
    <div className="flex min-h-screen flex-col pt-28 pb-40">
      <header className="px-6 text-center">
        <p className="font-sans text-[10px] tracking-[0.4em] text-smoke uppercase">Members Shop</p>
        <h1 className="mt-4 font-serif italic text-5xl text-paper sm:text-6xl">Take your pick.</h1>
        <p className="mt-4 font-sans text-sm text-smoke">Pickup at the next SOUS SOL event.</p>
      </header>

      {notice === 'success' && (
        <p role="status" className="mx-auto mt-8 max-w-md border border-white/10 px-5 py-3 text-center font-sans text-sm text-ash">
          Thank you! Your order is paid — confirmation with your order number will arrive by email.
        </p>
      )}
      {notice === 'cancelled' && (
        <p role="status" className="mx-auto mt-8 max-w-md border border-white/10 px-5 py-3 text-center font-sans text-sm text-smoke">
          Payment cancelled. Your cart is still here.
        </p>
      )}

      {products.length === 0 ? (
        <p className="mt-24 text-center font-sans text-sm text-smoke">Noch nichts im Shop. Bald.</p>
      ) : (
        <Carousel products={products} onOpen={setOpenProduct} />
      )}

      {/* Aligned with the reserved cart slot in GatedNav. */}
          <button
            type="button"
            aria-label={`Open cart, ${count} ${count === 1 ? 'item' : 'items'}`}
            onClick={() => setCartOpen(true)}
            className="fixed top-5 right-6 z-40 flex h-10 w-10 items-center justify-center text-paper/80 transition-colors hover:text-paper sm:right-12 md:right-20 lg:right-32"
          >
            <CartIcon />
            {count > 0 && <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-paper px-1 font-sans text-[9px] tabular-nums text-ink">{count}</span>}
          </button>

      <Sheet open={openProduct !== null} onClose={() => setOpenProduct(null)} label={openProduct?.name ?? 'Produkt'}>
        {openProduct && (
          <ProductDetail
            product={openProduct}
            quantityOf={quantityOf}
            onAdd={(variantId) => setQuantity(variantId, quantityOf(variantId) + 1)}
            onDone={() => { setOpenProduct(null); setCartOpen(true) }}
          />
        )}
      </Sheet>

      <Sheet open={cartOpen} onClose={() => setCartOpen(false)} label="Cart">
        <h2 className="font-serif italic text-3xl text-paper">Cart</h2>
        {cart.length === 0 ? (
          <p className="mt-6 font-sans text-sm text-smoke">Leer.</p>
        ) : (
          <>
            <ul className="mt-6 flex flex-col divide-y divide-white/8">
              {cart.map((line) => {
                const entry = variants.get(line.variantId)
                if (!entry) return null
                return (
                  <li key={line.variantId} className="flex items-center gap-4 py-4">
                    <div className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden border border-white/10 bg-white/5 text-smoke">
                      {entry.product.imageUrls[0] ? (
                        <Image src={entry.product.imageUrls[0]} alt={entry.product.name} width={56} height={64} unoptimized className="h-full w-full object-contain" />
                      ) : <CartIcon />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-sans text-sm text-ash">{entry.product.name}</p>
                      <p className="font-sans text-[11px] text-smoke">{entry.variant.label} · {euro(entry.product.price_cents)}</p>
                    </div>
                    <div className="flex items-center gap-3 font-sans text-sm text-ash">
                      <button type="button" onClick={() => setQuantity(line.variantId, line.quantity - 1)} className="h-8 w-8 border border-white/15 hover:border-white/40" aria-label="Weniger">−</button>
                      <span className="w-4 text-center tabular-nums">{line.quantity}</span>
                      <button type="button" onClick={() => setQuantity(line.variantId, line.quantity + 1)} disabled={line.quantity >= limitFor(line.variantId)} className="h-8 w-8 border border-white/15 hover:border-white/40 disabled:opacity-30" aria-label="Mehr">+</button>
                    </div>
                  </li>
                )
              })}
            </ul>
            <div className="mt-6 flex items-baseline justify-between border-t border-white/8 pt-5">
              <span className="font-sans text-[10px] tracking-[0.3em] text-smoke uppercase">Summe</span>
              <span className="font-sans text-lg text-paper">{euro(total)}</span>
            </div>
            <p className="mt-3 font-sans text-[11px] text-smoke">Pick up at the next SOUS SOL event. No shipping.</p>
            {error && <p role="alert" className="mt-4 font-sans text-sm text-white/70">{error}</p>}
            <button type="button" onClick={checkout} disabled={paying} className="mt-6 w-full bg-paper py-4 font-sans text-[11px] tracking-[0.25em] text-ink uppercase disabled:opacity-50">
              {paying ? '…' : 'Pay securely with Stripe →'}
            </button>
          </>
        )}
      </Sheet>
    </div>
  )
}

function Carousel({ products, onOpen }: { products: Product[]; onOpen: (product: Product) => void }) {
  const trackRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef<Array<HTMLDivElement | null>>([])

  // Centre card full size, neighbours shrink and fade with their distance from the centre.
  const update = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const centre = track.scrollLeft + track.clientWidth / 2
    for (const card of cardRefs.current) {
      if (!card) continue
      const distance = Math.min(1, Math.abs(card.offsetLeft + card.offsetWidth / 2 - centre) / card.offsetWidth)
      card.style.transform = `scale(${1 - distance * 0.16})`
      card.style.opacity = String(1 - distance * 0.45)
    }
  }, [])

  useEffect(() => {
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [update])

  function step(direction: number) {
    const card = cardRefs.current[0]
    trackRef.current?.scrollBy({ left: direction * (card?.offsetWidth ?? 300), behavior: 'smooth' })
  }

  return (
    <div className="relative mt-14">
      <div
        ref={trackRef}
        onScroll={() => requestAnimationFrame(update)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
          if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
        }}
        tabIndex={0}
        aria-label="Produkte"
        className="flex snap-x snap-mandatory gap-2 overflow-x-auto px-[calc(50%-min(34vw,150px))] py-6 outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {products.map((product, i) => {
          const locked = product.status === 'teaser'
          const soldOut = product.status === 'sold_out' || product.variants.every((v) => !v.is_active || v.remaining === 0)
          return (
            <div
              key={product.id}
              ref={(el) => { cardRefs.current[i] = el }}
              className="w-[68vw] max-w-[300px] shrink-0 snap-center transition-[transform,opacity] duration-150 ease-out"
            >
              <button
                type="button"
                disabled={locked}
                onClick={() => onOpen(product)}
                className="group block w-full border border-white/10 bg-white/[0.04] p-4 text-left backdrop-blur-sm transition-colors enabled:hover:border-white/25"
              >
                <div className="relative aspect-[4/5] overflow-hidden bg-white/[0.03]">
                  {product.imageUrls[0] && (
                    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs
                    <img
                      src={product.imageUrls[0]}
                      alt={locked ? '' : product.name}
                      draggable={false}
                      className={`h-full w-full object-cover ${locked ? 'scale-110 blur-xl saturate-50' : ''} ${soldOut && !locked ? 'grayscale' : ''}`}
                    />
                  )}
                  {locked && (
                    <span className="absolute inset-0 m-auto flex h-12 w-12 items-center justify-center rounded-full border border-white/40 bg-white/15 text-paper backdrop-blur-md">
                      <LockIcon />
                    </span>
                  )}
                </div>
                <div className="mt-4 flex items-baseline justify-between gap-3">
                  <span className="font-sans text-[11px] tracking-[0.25em] text-ash uppercase">{locked ? 'Coming soon' : product.name}</span>
                  <span className="font-sans text-[11px] text-smoke">
                    {locked ? '' : soldOut ? 'Sold out' : euro(product.price_cents)}
                  </span>
                </div>
              </button>
            </div>
          )
        })}
      </div>

      <div className="mt-6 flex items-center justify-center gap-8">
        <button type="button" onClick={() => step(-1)} className="hidden font-sans text-smoke hover:text-paper sm:block" aria-label="Back">←</button>
        <p className="font-sans text-[10px] tracking-[0.4em] text-mist uppercase">Swipe to explore</p>
        <button type="button" onClick={() => step(1)} className="hidden font-sans text-smoke hover:text-paper sm:block" aria-label="Next">→</button>
      </div>
    </div>
  )
}

function ProductDetail({
  product,
  quantityOf,
  onAdd,
  onDone,
}: {
  product: Product
  quantityOf: (variantId: string) => number
  onAdd: (variantId: string) => void
  onDone: () => void
}) {
  const buyable = product.status === 'live'
  const options = product.variants.filter((v) => v.is_active)
  const [selected, setSelected] = useState(() => options.find((v) => v.remaining !== 0)?.id ?? '')
  const variant = options.find((v) => v.id === selected)
  const atLimit = variant ? quantityOf(variant.id) >= Math.min(MAX_PER_LINE, variant.remaining ?? MAX_PER_LINE) : true

  return (
    <div>
      {product.imageUrls.length > 0 && (
        <div className="-mx-6 flex snap-x snap-mandatory gap-2 overflow-x-auto px-6 [scrollbar-width:none]">
          {product.imageUrls.map((url) => (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs
            <img key={url} src={url} alt={product.name} className="aspect-[4/5] w-[80%] shrink-0 snap-center object-cover" />
          ))}
        </div>
      )}
      <div className="mt-6 flex items-baseline justify-between gap-4">
        <h2 className="font-serif italic text-3xl text-paper">{product.name}</h2>
        <span className="font-sans text-sm text-ash">{euro(product.price_cents)}</span>
      </div>
      {product.description && <p className="mt-4 whitespace-pre-line font-sans text-sm text-smoke">{product.description}</p>}

      {buyable && options.length > 0 ? (
        <>
          <p className="mt-8 font-sans text-[10px] tracking-[0.3em] text-mist uppercase">Size</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {options.map((option) => (
              <button
                key={option.id}
                type="button"
                disabled={option.remaining === 0}
                onClick={() => setSelected(option.id)}
                aria-pressed={selected === option.id}
                className={`min-w-12 border px-4 py-2 font-sans text-sm transition-colors disabled:line-through disabled:opacity-30 ${
                  selected === option.id ? 'border-paper text-paper' : 'border-white/15 text-ash hover:border-white/40'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          {variant?.remaining != null && variant.remaining <= 3 && (
            <p className="mt-3 font-sans text-[11px] text-smoke">Nur noch {variant.remaining}.</p>
          )}
          <div className="mt-8 flex gap-3">
            <button
              type="button"
              disabled={!variant || atLimit}
              onClick={() => variant && onAdd(variant.id)}
              className="flex-1 bg-paper py-4 font-sans text-[11px] tracking-[0.25em] text-ink uppercase disabled:opacity-40"
            >
              {variant && quantityOf(variant.id) > 0 ? `Add to cart (${quantityOf(variant.id)})` : 'Add to cart'}
            </button>
            <button type="button" onClick={onDone} className="border border-white/15 px-5 font-sans text-[11px] tracking-[0.2em] text-ash uppercase hover:border-white/40">
              View cart
            </button>
          </div>
        </>
      ) : (
        <p className="mt-8 font-sans text-sm text-smoke">Sold out.</p>
      )}
    </div>
  )
}

function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-50 bg-black/70" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          {/* Bottom sheet on phones, centred dialog from sm up */}
          <motion.div
            className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={label}
              className="pointer-events-auto max-h-[90vh] w-full max-w-lg overflow-y-auto border-t border-white/10 bg-ink px-6 pt-6 pb-10 sm:border"
            >
              <button type="button" onClick={onClose} className="mb-4 ml-auto block font-sans text-[10px] tracking-[0.2em] text-smoke uppercase hover:text-paper">Close ✕</button>
              {children}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
