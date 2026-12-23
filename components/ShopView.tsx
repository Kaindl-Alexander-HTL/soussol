'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BackButton } from '@/components/BackButton'
import { errorMessage } from '@/lib/form-error'
import { isSoldOut } from '@/lib/shop'
import { useBackFromCheckout } from '@/lib/use-back-from-checkout'
import type { ProductStatus } from '@/lib/types'

type Variant = { id: string; label: string; is_active: boolean; remaining: number | null }
type Product = {
  id: string
  name: string
  description: string | null
  price_cents: number
  status: ProductStatus
  imageUrls: string[]
  modelImageUrls?: string[]
  variants: Variant[]
}
type CartLine = { variantId: string; quantity: number }

const STATUS_LABEL: Record<ProductStatus, string> = { draft: 'Draft · hidden', teaser: 'Teaser', live: 'Live', sold_out: 'Sold out' }

export const CART_KEY = 'soussol-cart'
export const CHECKOUT_KEY = 'soussol-checkout' // order id of the last checkout started here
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

// editBase: admin preview — every piece (drafts and teasers too) links to its editor, no cart.
export function ShopView({ products, notice, paidOrderIds = [], isGuest = false, editBase }: { products: Product[]; notice: 'cancelled' | null; paidOrderIds?: string[]; isGuest?: boolean; editBase?: string }) {
  const variants = new Map(
    products.flatMap((product) => product.variants.map((variant) => [variant.id, { product, variant }] as const)),
  )
  const [cart, setCart] = useState<CartLine[]>([])
  const [loaded, setLoaded] = useState(false)
  const [openProduct, setOpenProduct] = useState<Product | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  // Stable, so PieceView's open/close effect runs once per piece, not on every cart change.
  const closePiece = useCallback(() => setOpenProduct(null), [])
  // Short "Added" note after the product view closes, so the tap has visible feedback.
  const [added, setAdded] = useState<string | null>(null)
  useEffect(() => {
    if (!added) return
    const timer = setTimeout(() => setAdded(null), 2500)
    return () => clearTimeout(timer)
  }, [added])
  const [error, setError] = useState('')
  const [paying, setPaying] = useState(false)
  const [paid, setPaid] = useState(false)
  const [buyerName, setBuyerName] = useState('')
  const [buyerEmail, setBuyerEmail] = useState('')
  useBackFromCheckout(() => setPaying(false))

  // Cart survives a cancelled Stripe checkout; after a paid one it is cleared — also when the buyer
  // lost signal and never saw the thank-you page, so nobody pays for the same cart twice.
  useEffect(() => {
    if (paidOrderIds.includes(localStorage.getItem(CHECKOUT_KEY) ?? '')) {
      localStorage.removeItem(CART_KEY)
      localStorage.removeItem(CHECKOUT_KEY)
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
      setPaid(true)
    } else {
      try {
        const stored = JSON.parse(localStorage.getItem(CART_KEY) ?? '[]') as CartLine[]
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

  async function checkout(e?: React.FormEvent) {
    e?.preventDefault()
    if (paying) return
    if (isGuest && (!buyerName.trim() || !buyerEmail.trim())) {
      setError('Please enter your name and email.')
      return
    }
    setPaying(true)
    setError('')
    const previousOrder = localStorage.getItem(CHECKOUT_KEY) || undefined
    const response = await fetch('/api/shop/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart.map((line) => ({ variant_id: line.variantId, quantity: line.quantity })),
        ...(isGuest ? { buyer_name: buyerName.trim(), buyer_email: buyerEmail.trim(), replaces: previousOrder } : {}),
      }),
    }).catch(() => null)
    const json = await response?.json().catch(() => ({}))
    if (!response?.ok || typeof json.url !== 'string') {
      setError(errorMessage(json?.error, 'Could not start checkout. Check your connection and try again.'))
      setPaying(false)
      return
    }
    localStorage.setItem(CHECKOUT_KEY, json.order_id)
    window.location.assign(json.url)
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="flex min-h-screen flex-col pt-28 sm:pt-36 pb-40">
      {!editBase && (
        <div className="px-6 sm:px-12 md:px-20 lg:px-32 mb-4">
          <BackButton fallback="/" />
        </div>
      )}
      <header className="px-6 text-center">
        <p className="font-sans text-[12px] tracking-[0.4em] text-smoke uppercase">SOUS SOL Shop</p>
        <h1 className="mt-4 font-serif italic text-5xl text-paper sm:text-6xl">Take your pick.</h1>
        <p className="mt-4 font-sans text-sm text-smoke">Pickup at the next SOUS SOL event.</p>
        <nav className="mt-3 flex flex-wrap items-center justify-center gap-x-4 text-[11px] tracking-[0.12em] text-mist uppercase underline underline-offset-4">
          <Link className="py-2 hover:text-paper" href="/shop/withdraw">Withdraw from contract</Link>
          <Link className="py-2 hover:text-paper" href="/impressum">Legal notice</Link>
          <Link className="py-2 hover:text-paper" href="/datenschutz">Privacy</Link>
        </nav>
      </header>

      {paid && (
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
        <p className="mt-24 text-center font-sans text-sm text-smoke">Nothing in the shop yet. Soon.</p>
      ) : (
        <Wardrobe products={products} onOpen={setOpenProduct} hiddenId={openProduct?.id ?? null} editBase={editBase} />
      )}

      {/* Aligned with the reserved cart slot in GatedNav. */}
          {!editBase && <button
            type="button"
            aria-label={`Open cart, ${count} ${count === 1 ? 'item' : 'items'}`}
            onClick={() => setCartOpen(true)}
            className="fixed top-5 right-6 z-40 flex h-10 w-10 items-center justify-center text-paper/80 transition-colors hover:text-paper sm:right-12 md:right-20 lg:right-32"
          >
            <CartIcon />
            {count > 0 && (
              <motion.span
                key={count}
                initial={{ scale: 1.8 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-paper px-1 font-sans text-[11px] tabular-nums text-ink"
              >
                {count}
              </motion.span>
            )}
          </button>}

      <AnimatePresence>
        {openProduct && (
          <PieceView key={openProduct.id} product={openProduct} onClose={closePiece}>
            <ProductDetail
              product={openProduct}
              quantityOf={quantityOf}
              onAdd={(variantId) => { setQuantity(variantId, quantityOf(variantId) + 1); setAdded(openProduct.name); setOpenProduct(null) }}
              onDone={() => { setOpenProduct(null); setCartOpen(true) }}
            />
          </PieceView>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {added && (
          <motion.div
            role="status"
            className="fixed top-20 right-6 z-40 flex items-center gap-4 border border-white/15 bg-ink/95 px-4 py-3 backdrop-blur-sm sm:right-12 md:right-20 lg:right-32"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
          >
            <span className="font-sans text-[13px] text-ash">{added} added</span>
            <button type="button" onClick={() => { setAdded(null); setCartOpen(true) }} className="min-h-11 font-sans text-[12px] tracking-[0.2em] text-paper uppercase hover:text-spark">
              View cart
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <Sheet open={cartOpen} onClose={() => setCartOpen(false)} label="Cart">
        <h2 className="font-serif italic text-3xl text-paper">Cart</h2>
        {cart.length === 0 ? (
          <p className="mt-6 font-sans text-sm text-smoke">Your cart is empty.</p>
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
                      <p className="font-sans text-[13px] text-smoke">{entry.variant.label} · {euro(entry.product.price_cents)}</p>
                    </div>
                    <div className="flex items-center gap-3 font-sans text-sm text-ash">
                      <button type="button" onClick={() => setQuantity(line.variantId, line.quantity - 1)} className="h-8 w-8 border border-white/15 hover:border-white/40" aria-label="Fewer">−</button>
                      <span className="w-4 text-center tabular-nums">{line.quantity}</span>
                      <button type="button" onClick={() => setQuantity(line.variantId, line.quantity + 1)} disabled={line.quantity >= limitFor(line.variantId)} className="h-8 w-8 border border-white/15 hover:border-white/40 disabled:opacity-30" aria-label="More">+</button>
                    </div>
                  </li>
                )
              })}
            </ul>
            <form onSubmit={checkout} className="mt-6 flex flex-col">
              <div className="flex items-baseline justify-between border-t border-white/8 pt-5">
                <span className="font-sans text-[12px] tracking-[0.3em] text-smoke uppercase">Total</span>
                <span className="font-sans text-lg text-paper">{euro(total)}</span>
              </div>
              <p className="mt-3 font-sans text-[13px] text-smoke">Pick up at the next SOUS SOL event. No shipping.</p>
              <p className="mt-2 text-sm text-ash">Sold by Tim Tanzer · Final prices in EUR. <Link className="underline" href="/shop/withdraw#terms">Terms, warranty and returns</Link> · <Link className="underline" href="/datenschutz">Privacy</Link></p>
              {isGuest && (
                <div className="mt-5 flex flex-col gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-sans text-[12px] tracking-[0.25em] text-mist uppercase">Name *</span>
                    <input
                      required
                      maxLength={200}
                      autoComplete="name"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      disabled={paying}
                      className="w-full border-b border-white/30 bg-transparent py-2 font-sans text-sm font-light text-spark outline-none transition-colors focus:border-white/50"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-sans text-[12px] tracking-[0.25em] text-mist uppercase">Email *</span>
                    <input
                      type="email"
                      required
                      maxLength={200}
                      autoComplete="email"
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      disabled={paying}
                      className="w-full border-b border-white/30 bg-transparent py-2 font-sans text-sm font-light text-spark outline-none transition-colors focus:border-white/50"
                    />
                  </label>
                </div>
              )}
              {error && <p role="alert" className="mt-4 font-sans text-sm text-white/70">{error}</p>}
              <button type="submit" disabled={paying} className="mt-6 w-full bg-paper py-4 font-sans text-[13px] tracking-[0.25em] text-ink uppercase disabled:opacity-50">
                {paying ? '…' : `Pay ${euro(total)}`}
              </button>
            </form>
          </>
        )}
      </Sheet>
    </div>
    </MotionConfig>
  )
}

function Hanger() {
  return (
    <svg viewBox="0 0 120 44" className="mx-auto -mb-px block h-[44px] w-[120px]" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M60 18V12a5 5 0 1 0-5-5" />
      <path d="M60 18 6 40h108L60 18Z" />
    </svg>
  )
}

// A rail of hanging pieces: scroll sideways through the wardrobe, pick one to pull it out.
function Wardrobe({ products, onOpen, hiddenId, editBase }: { products: Product[]; onOpen: (product: Product) => void; hiddenId: string | null; editBase?: string }) {
  const railRef = useRef<HTMLUListElement>(null)
  const router = useRouter()

  // Mouse wheels only scroll vertically: walk along the rail instead, and hand the wheel
  // back to the page at either end so the page never gets stuck. Native listener: React's is passive.
  useEffect(() => {
    const rail = railRef.current
    if (!rail) return
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      const atEnd = e.deltaY > 0 ? rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1 : rail.scrollLeft <= 0
      if (atEnd) return
      e.preventDefault()
      rail.scrollLeft += e.deltaY
    }
    rail.addEventListener('wheel', onWheel, { passive: false })
    return () => rail.removeEventListener('wheel', onWheel)
  }, [])

  // Pieces swing a little when the rail moves, like clothes on a real rod.
  useEffect(() => {
    const rail = railRef.current
    if (!rail || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let last = rail.scrollLeft
    let lastTime = performance.now()
    let settle: ReturnType<typeof setTimeout> | undefined
    const onScroll = () => {
      const now = performance.now()
      const velocity = (rail.scrollLeft - last) / Math.max(1, now - lastTime)
      last = rail.scrollLeft
      lastTime = now
      rail.style.setProperty('--sway', `${Math.max(-9, Math.min(9, -velocity * 6))}deg`)
      clearTimeout(settle)
      settle = setTimeout(() => rail.style.setProperty('--sway', '0deg'), 90)
    }
    rail.addEventListener('scroll', onScroll, { passive: true })
    return () => { rail.removeEventListener('scroll', onScroll); clearTimeout(settle) }
  }, [])

  // Mouse: grab the rail and fling it, like a finger does on a phone. A drag never opens a piece.
  useEffect(() => {
    const rail = railRef.current
    if (!rail) return
    let startX = 0
    let startLeft = 0
    let lastX = 0
    let lastTime = 0
    let velocity = 0
    let dragging = false
    let moved = false
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      dragging = true
      moved = false
      startX = lastX = e.clientX
      startLeft = rail.scrollLeft
      lastTime = performance.now()
      velocity = 0
    }
    const onMove = (e: PointerEvent) => {
      if (!dragging) return
      if (!moved && Math.abs(e.clientX - startX) < 5) return
      if (!moved) {
        moved = true
        rail.style.scrollSnapType = 'none'
        rail.style.cursor = 'grabbing'
      }
      const now = performance.now()
      velocity = (e.clientX - lastX) / Math.max(1, now - lastTime)
      lastX = e.clientX
      lastTime = now
      rail.scrollLeft = startLeft - (e.clientX - startX)
    }
    const onUp = () => {
      if (!dragging) return
      dragging = false
      rail.style.cursor = ''
      if (!moved) return
      // Coast on, then let snapping settle the nearest piece.
      rail.scrollBy({ left: -velocity * 250, behavior: 'smooth' })
      setTimeout(() => { rail.style.scrollSnapType = '' }, 350)
    }
    const onClick = (e: MouseEvent) => {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false }
    }
    rail.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    rail.addEventListener('click', onClick, true)
    return () => {
      rail.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      rail.removeEventListener('click', onClick, true)
    }
  }, [])

  function step(direction: number) {
    const rail = railRef.current
    rail?.scrollBy({ left: direction * rail.clientWidth * 0.6, behavior: 'smooth' })
  }

  return (
    <div className="relative mt-14">
      {/* The rod; pieces hang from it and scroll beneath. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[10px] z-10 h-[3px] bg-gradient-to-b from-paper/70 to-paper/20 shadow-[0_6px_18px_rgba(0,0,0,0.6)]" />
      <ul
        ref={railRef}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
          if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
        }}
        aria-label="Wardrobe"
        className="flex cursor-grab snap-x snap-mandatory gap-4 select-none overflow-x-auto scroll-px-6 px-6 pb-10 [scrollbar-width:none] sm:gap-5 sm:px-12 md:px-20 lg:px-32 [&::-webkit-scrollbar]:hidden"
      >
        {products.map((product, index) => {
          const locked = !editBase && product.status === 'teaser'
          const soldOut = isSoldOut(product.status, product.variants)
          return (
            <motion.li
              key={product.id}
              className="w-[56vw] max-w-[230px] shrink-0 snap-start"
              style={{ transformOrigin: '50% 11px' }}
              initial={{ opacity: 0, y: -36, rotate: -5 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 140, damping: 11, delay: 0.15 + index * 0.08 }}
            >
              <div className="[transform:rotate(var(--sway,0deg))] transition-transform duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)] [transform-origin:50%_11px]">
              <button
                type="button"
                disabled={locked}
                onClick={() => (editBase ? router.push(`${editBase}/${product.id}`) : onOpen(product))}
                aria-label={editBase ? `Edit ${product.name}` : locked ? 'Coming soon' : `${product.name}, ${soldOut ? 'sold out' : euro(product.price_cents)}`}
                className="hang group block w-full pt-1 text-left text-paper/60 outline-none enabled:hover:text-paper focus-visible:text-paper"
              >
                <Hanger />
                <div className="relative aspect-[3/4] overflow-hidden bg-white/[0.04] ring-1 ring-white/10 transition-[box-shadow] duration-300 group-enabled:group-hover:ring-white/30 group-focus-visible:ring-2 group-focus-visible:ring-paper">
                  {product.imageUrls[0] && (
                    <motion.img
                      layoutId={`piece-${product.id}`}
                      src={product.imageUrls[0]}
                      alt=""
                      loading="lazy"
                      draggable={false}
                      style={{ opacity: hiddenId === product.id ? 0 : 1 }}
                      className={`h-full w-full object-cover ${locked ? 'scale-110 blur-xl saturate-50' : ''} ${soldOut && !locked ? 'grayscale' : ''}`}
                    />
                  )}
                  {editBase && (
                    <>
                      <span className="absolute top-2 left-2 bg-ink/80 px-2 py-1 font-sans text-[11px] tracking-[0.2em] text-paper uppercase">{STATUS_LABEL[product.status]}</span>
                      <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-2 text-center font-sans text-[12px] tracking-[0.3em] text-paper uppercase opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">Edit</span>
                    </>
                  )}
                  {locked && (
                    <span className="absolute inset-0 m-auto flex h-12 w-12 items-center justify-center rounded-full border border-white/40 bg-white/15 text-paper backdrop-blur-md">
                      <LockIcon />
                    </span>
                  )}
                </div>
                <span className="mt-3 flex items-baseline justify-between gap-2 font-sans text-[13px]">
                  <span className="truncate tracking-[0.2em] text-ash uppercase">{locked ? 'Coming soon' : product.name}</span>
                  <span className="shrink-0 text-smoke">{locked ? '' : soldOut ? 'Sold out' : euro(product.price_cents)}</span>
                </span>
              </button>
              </div>
            </motion.li>
          )
        })}
      </ul>

      <div className="flex items-center justify-center gap-6">
        <button type="button" onClick={() => step(-1)} className="hidden h-11 w-11 font-sans text-smoke hover:text-paper sm:block" aria-label="Previous pieces">←</button>
        <p className="font-sans text-[12px] tracking-[0.4em] text-smoke uppercase">Browse the rail</p>
        <button type="button" onClick={() => step(1)} className="hidden h-11 w-11 font-sans text-smoke hover:text-paper sm:block" aria-label="More pieces">→</button>
      </div>
    </div>
  )
}

// The picked piece, pulled off the rail: its photo grows out of the hanger into a large view.
// Pointer position inside the (unscaled) frame around the zoomed element, in percent.
function originOf(e: React.MouseEvent<HTMLElement>) {
  const r = (e.currentTarget.parentElement ?? e.currentTarget).getBoundingClientRect()
  const clamp = (v: number) => Math.min(100, Math.max(0, v))
  return { x: clamp(((e.clientX - r.left) / r.width) * 100), y: clamp(((e.clientY - r.top) / r.height) * 100) }
}

function PieceView({ product, onClose, children }: { product: Product; onClose: () => void; children: React.ReactNode }) {
  const [shown, setShown] = useState(0)
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      // Keyboard users land back on the piece they opened.
      opener?.focus({ preventScroll: true })
    }
  }, [onClose])

  // Product shots first (the first one is the rail image), then the piece being worn.
  const gallery = [...product.imageUrls, ...(product.modelImageUrls ?? [])]
  const productShots = product.imageUrls.length

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      className="fixed inset-0 z-50 overflow-y-auto bg-ink/95 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={onClose}
    >
      <div className="mx-auto grid min-h-full max-w-6xl items-center gap-8 px-6 py-20 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-14 md:px-12" onClick={(e) => e.stopPropagation()}>
        <div>
          <div className="relative mx-auto aspect-[3/4] max-h-[72vh] overflow-hidden bg-white/[0.04]">
            {gallery[0] && (
              // Tap/click zooms 2.5x at that spot; moving the pointer or finger pans. The wrapper carries
              // the zoom so it does not fight motion's layout transform on the image.
              <div
                role="button"
                tabIndex={0}
                aria-label={zoom ? 'Zoom out' : 'Zoom in'}
                aria-pressed={!!zoom}
                onClick={(e) => setZoom(zoom ? null : originOf(e))}
                onPointerMove={(e) => { if (zoom) setZoom(originOf(e)) }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setZoom(zoom ? null : { x: 50, y: 50 }) } }}
                className={`h-full w-full transition-transform duration-200 ${zoom ? 'cursor-zoom-out touch-none' : 'cursor-zoom-in'}`}
                style={zoom ? { transform: 'scale(2.5)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
              >
                <motion.img
                  layoutId={`piece-${product.id}`}
                  src={gallery[shown] ?? gallery[0]}
                  alt={product.name}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full w-full object-cover"
                  draggable={false}
                />
              </div>
            )}
            {!zoom && gallery[0] && (
              <span className="pointer-events-none absolute right-3 bottom-3 bg-ink/70 px-2 py-1 font-sans text-[11px] tracking-[0.2em] text-ash uppercase">Tap to zoom</span>
            )}
          </div>
          {gallery.length > 1 && (
            <div className="mt-3 flex justify-center gap-2 overflow-x-auto [scrollbar-width:none]">
              {gallery.map((url, i) => (
                <button key={url} type="button" onClick={() => { setShown(i); setZoom(null) }} aria-label={i < productShots ? `Photo ${i + 1}` : `Model photo ${i - productShots + 1}`} aria-pressed={shown === i} className={`h-16 w-12 shrink-0 overflow-hidden ring-1 transition ${shown === i ? 'ring-paper' : 'ring-white/10 opacity-60 hover:opacity-100'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs */}
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
              {(product.modelImageUrls?.length ?? 0) > 0 && productShots > 0 && shown < productShots && (
                <button type="button" onClick={() => { setShown(productShots); setZoom(null) }} className="ml-2 shrink-0 self-center font-sans text-[12px] tracking-[0.2em] text-smoke uppercase hover:text-paper">On model →</button>
              )}
            </div>
          )}
        </div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.35 }}>
          {children}
        </motion.div>
      </div>
      <button ref={closeRef} type="button" onClick={onClose} className="fixed top-5 right-6 h-11 px-2 font-sans text-[12px] tracking-[0.2em] text-smoke uppercase hover:text-paper sm:right-12">Back to rail ✕</button>
    </motion.div>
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
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-serif italic text-4xl text-paper sm:text-5xl">{product.name}</h2>
        <span className="font-sans text-sm text-ash">{euro(product.price_cents)}</span>
      </div>
      {product.description && <p className="mt-4 whitespace-pre-line font-sans text-sm text-smoke">{product.description}</p>}

      {buyable && options.length > 0 ? (
        <>
          <p className="mt-8 font-sans text-[12px] tracking-[0.3em] text-smoke uppercase">Size</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {options.map((option) => (
              <button
                key={option.id}
                type="button"
                disabled={option.remaining === 0}
                onClick={() => setSelected(option.id)}
                aria-pressed={selected === option.id}
                className={`min-h-11 min-w-12 border px-4 py-2 font-sans text-sm transition-colors disabled:line-through disabled:opacity-30 ${
                  selected === option.id ? 'border-paper text-paper' : 'border-white/15 text-ash hover:border-white/40'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          {variant?.remaining != null && variant.remaining <= 3 && (
            <p className="mt-3 font-sans text-[13px] text-smoke">Only {variant.remaining} left.</p>
          )}
          <div className="mt-8 flex gap-3">
            <button
              type="button"
              disabled={!variant || atLimit}
              onClick={() => variant && onAdd(variant.id)}
              className="flex-1 bg-paper py-4 font-sans text-[13px] tracking-[0.25em] text-ink uppercase disabled:opacity-40"
            >
              {variant && quantityOf(variant.id) > 0 ? `Add to cart (${quantityOf(variant.id)})` : 'Add to cart'}
            </button>
            <button type="button" onClick={onDone} className="border border-white/15 px-5 font-sans text-[13px] tracking-[0.2em] text-ash uppercase hover:border-white/40">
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
          {/* Drawer from the right edge, like most shops' carts; full width on phones. */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col overflow-y-auto border-l border-white/10 bg-ink px-6 pt-6 pb-[max(2.5rem,env(safe-area-inset-bottom))]"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <button type="button" onClick={onClose} className="mb-4 ml-auto block min-h-11 px-2 font-sans text-[12px] tracking-[0.2em] text-smoke uppercase hover:text-paper">Close ✕</button>
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
