'use client'

import { useState } from 'react'
import type { Bucket } from '@/lib/sales'

const euro = (cents: number) => (cents / 100).toLocaleString('de-AT', { style: 'currency', currency: 'EUR', maximumFractionDigits: cents % 100 ? 2 : 0 })

// One series (total sales per day or month); the hover card splits it into shop and tickets.
export function SalesChart({ data }: { data: Bucket[] }) {
  const [active, setActive] = useState<number | null>(null)
  const totals = data.map((b) => b.shop + b.ticket)
  const max = Math.max(...totals, 0)
  // Round the top of the scale to a readable number so the gridline labels are clean.
  const step = max <= 0 ? 1000 : 10 ** Math.floor(Math.log10(max / 100)) * 100
  const top = max <= 0 ? 1000 : Math.ceil(max / step) * step
  const labelEvery = Math.ceil(data.length / 7)
  const shown = active === null ? null : data[active]

  return (
    <figure className="relative">
      <div className="flex h-56 items-stretch gap-3">
        {/* y-axis: three recessive gridline labels */}
        <div className="flex w-14 shrink-0 flex-col justify-between pb-6 text-right font-sans text-[11px] text-mist tabular-nums">
          <span>{euro(top)}</span>
          <span>{euro(top / 2)}</span>
          <span>0 €</span>
        </div>
        <div className="relative flex-1">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
            <span className="border-t border-white/[0.06]" />
            <span className="border-t border-white/[0.06]" />
            <span className="border-t border-white/15" />
          </div>
          <div className="absolute inset-x-0 top-0 bottom-6 flex items-end gap-[2px]" onMouseLeave={() => setActive(null)}>
            {data.map((bucket, i) => {
              const total = totals[i]
              return (
                <button
                  key={bucket.key}
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  aria-label={`${bucket.label}: ${euro(total)}`}
                  className="group relative flex h-full flex-1 items-end outline-none"
                >
                  <span
                    className={`block w-full rounded-t-[4px] transition-colors ${active === i ? 'bg-paper' : 'bg-paper/55 group-focus-visible:bg-paper'}`}
                    style={{ height: total ? `max(2px, ${(total / top) * 100}%)` : 0 }}
                  />
                </button>
              )
            })}
          </div>
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 flex h-5 gap-[2px] font-sans text-[11px] text-mist">
            {data.map((bucket, i) => (
              <span key={bucket.key} className="flex-1 overflow-visible whitespace-nowrap">{i % labelEvery === 0 ? bucket.label : ''}</span>
            ))}
          </div>
        </div>
      </div>
      {shown && (
        <div role="status" className="pointer-events-none absolute top-0 right-0 border border-white/10 bg-ink/95 px-4 py-3 font-sans text-[13px] shadow-lg">
          <p className="text-mist">{shown.label}</p>
          <p className="mt-1 text-lg text-paper tabular-nums">{euro(shown.shop + shown.ticket)}</p>
          <p className="mt-1 text-smoke tabular-nums">Shop {euro(shown.shop)} · Tickets {euro(shown.ticket)}</p>
        </div>
      )}
      {max === 0 && <p className="absolute inset-x-0 top-20 text-center font-sans text-sm text-mist">No sales in this period.</p>}
    </figure>
  )
}
