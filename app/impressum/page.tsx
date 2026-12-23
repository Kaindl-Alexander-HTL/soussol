import type { Metadata } from 'next'
import Link from 'next/link'
import { getLegalContactEmail } from '@/lib/legal-contact'
import { LEGAL_ADDRESS } from '@/lib/legal'

export const metadata: Metadata = {
  title: 'Legal notice — SOUS SOL',
  robots: { index: false, follow: false },
}

export default async function LegalNoticePage() {
  const contactEmail = await getLegalContactEmail()
  return (
    <main className="min-h-screen bg-ink px-6 pb-24 pt-32 sm:pt-40 sm:px-12 md:px-20 lg:px-32">
      <nav aria-label="Site" className="mb-8 flex gap-8">
        <Link href="/" className="inline-flex min-h-11 items-center font-sans text-[12px] tracking-[0.25em] text-mist uppercase transition-colors hover:text-ash">← SOUS SOL</Link>
        <Link href="/shop" className="inline-flex min-h-11 items-center font-sans text-[12px] tracking-[0.25em] text-mist uppercase transition-colors hover:text-ash">Shop</Link>
      </nav>

      <h1 className="mb-12 font-serif italic text-[clamp(2rem,5vw,3.5rem)] leading-tight text-spark">
        Legal notice
      </h1>

      <div className="max-w-2xl space-y-10 font-sans text-sm font-light leading-relaxed text-ash">

        {/* Site owner */}
        <section className="space-y-3">
          <h2 className="font-sans text-[12px] tracking-[0.3em] text-mist uppercase">
            Media owner, operator & seller
          </h2>
          <p>
            {LEGAL_ADDRESS.name} · Sole proprietor trading as SOUS SOL<br />
            {LEGAL_ADDRESS.street}<br />
            {LEGAL_ADDRESS.postalCode} {LEGAL_ADDRESS.city}<br />
            {LEGAL_ADDRESS.country}
          </p>
          <p>Phone: <a className="underline" href={`tel:${LEGAL_ADDRESS.phone.replaceAll(' ', '')}`}>{LEGAL_ADDRESS.phone}</a></p>
          <p>Trade authority: <a className="underline" href="https://www.puchenau.at/Bezirkshauptmannschaft_Urfahr-Umgebung">Bezirkshauptmannschaft Urfahr-Umgebung</a>, Linz</p>
          <p>Chamber membership: Wirtschaftskammer Oberösterreich · Austria</p>
          <p>Business reference (Geschäftszahl): {LEGAL_ADDRESS.fileNumber}</p>
          {contactEmail && <p>
            Email: <a href={`mailto:${contactEmail}`} className="text-spark underline underline-offset-2">{contactEmail}</a>
          </p>}
        </section>

        <section className="space-y-3">
          <h2 className="text-[12px] tracking-[0.3em] text-mist uppercase">Business and editorial purpose</h2>
          <p>Tim Tanzer operates SOUS SOL as an Austrian sole proprietorship. This site documents the Linz sports community, organises events and offers event tickets and clothing for sale.</p>
          <p>Applicable trade rules include the Austrian <a className="underline" href="https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10007517">Gewerbeordnung 1994</a>.</p>
          <p><Link className="underline" href="/shop/withdraw">Shop terms and withdrawal</Link> · <Link className="underline" href="/datenschutz">Privacy policy</Link></p>
        </section>
      </div>
    </main>
  )
}
