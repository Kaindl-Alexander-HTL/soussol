import type { Metadata } from 'next'
import Link from 'next/link'
import { getLegalContactEmail } from '@/lib/legal-contact'
import { LEGAL_ADDRESS } from '@/lib/legal'

export const metadata: Metadata = {
  title: 'Privacy policy — SOUS SOL',
  robots: { index: false, follow: false },
}

export default async function PrivacyPolicyPage() {
  const contactEmail = await getLegalContactEmail()
  return (
    <main className="min-h-screen bg-ink px-6 pb-24 pt-32 sm:pt-40 sm:px-12 md:px-20 lg:px-32">
      <nav aria-label="Site" className="mb-8 flex gap-8">
        <Link href="/" className="inline-flex min-h-11 items-center font-sans text-[12px] tracking-[0.25em] text-mist uppercase transition-colors hover:text-ash">← SOUS SOL</Link>
        <Link href="/shop" className="inline-flex min-h-11 items-center font-sans text-[12px] tracking-[0.25em] text-mist uppercase transition-colors hover:text-ash">Shop</Link>
      </nav>

      <h1 className="mb-12 font-serif italic text-[clamp(2rem,5vw,3.5rem)] leading-tight text-spark">
        Privacy policy
      </h1>

      <div className="max-w-2xl space-y-10 font-sans text-sm font-light leading-relaxed text-ash">

        {/* Verantwortlicher */}
        <section className="space-y-3">
          <h2 className="font-sans text-[12px] tracking-[0.3em] text-mist uppercase">
            Data controller
          </h2>
          <p>
            {LEGAL_ADDRESS.name}, sole proprietor trading as SOUS SOL<br />
            {LEGAL_ADDRESS.street}, {LEGAL_ADDRESS.postalCode} {LEGAL_ADDRESS.city}<br />
            {contactEmail && <>Email: <a href={`mailto:${contactEmail}`} className="text-spark underline underline-offset-2">{contactEmail}</a></>}
          </p>
          <p>
            Contact us by email to request access to, correction of, or deletion of your stored data.
            Members can delete their account themselves under Settings.
          </p>
        </section>

        {/* Welche Daten */}
        <section className="space-y-3">
          <h2 className="font-sans text-[12px] tracking-[0.3em] text-mist uppercase">
            Data we process
          </h2>
          <p>
            When you register for an event, we store:
          </p>
          <ul className="space-y-1 pl-4">
            <li className="list-disc list-outside text-ash">
              Your name (full name or nickname)
            </li>
            <li className="list-disc list-outside text-ash">
              Your voluntary contact details (Instagram, Strava, phone, or email)
            </li>
            <li className="list-disc list-outside text-ash">
              Optionally, a short note
            </li>
            <li className="list-disc list-outside text-ash">
              The time of registration
            </li>
          </ul>
          <p>
            For applications, we also store your email address and message.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-[12px] tracking-[0.3em] text-mist uppercase">Membership, events and orders</h2>
          <p>We use application and account information to manage access, and event details to coordinate attendance and waiting lists. Our legitimate interests include running the community and protecting accounts against abuse (Art. 6(1)(f) GDPR).</p>
          <p>For online purchases we need your name and email to process orders, send tickets or pickup details, and handle returns. We record items, sizes, quantities, prices, payment references, status and collection. Without the required details we cannot complete an online order. This processing is necessary for the contract and related requests (Art. 6(1)(b) GDPR).</p>
          <p>Stripe processes online payments. Resend delivers transactional email, including order and withdrawal confirmations. Admins can record sales in person without customer contact details. Accounting exports contain transaction details and any notes entered by admins.</p>
          <p>Event photos may appear in the archive. Contact us to request removal. Opening an external Picdrop gallery connects your browser to Picdrop, which receives connection data such as your IP address.</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-[12px] tracking-[0.3em] text-mist uppercase">Retention</h2>
          <p>Event and application records are needed for coordination, follow-up and handling disputes. Account data is used for the duration of membership. Deleting your account does not erase records needed to meet legal obligations (Art. 6(1)(c) GDPR). Austrian accounting records are generally kept for seven years from the end of the relevant calendar year, longer if required for pending proceedings.</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-[12px] tracking-[0.3em] text-mist uppercase">Cookies and local storage</h2>
          <p>The sous_pass cookie contains a signed member identifier and session version for up to one year. Password recovery uses sous_reset for up to 15 minutes. Supabase cookies maintain admin sessions. Your browser stores the shopping cart and checkout reference locally to restore the cart and handle interrupted payments.</p>
        </section>

        {/* Hosting */}
        <section className="space-y-3">
          <h2 className="font-sans text-[12px] tracking-[0.3em] text-mist uppercase">
            Hosting & infrastructure
          </h2>
          <p>
            <span className="text-spark">Vercel Inc.</span> (San Francisco, USA) —
            web hosting. When a page is requested, technical connection data (IP address and
            timestamp) may be retained briefly in server logs. Vercel processes data under
            Standard Contractual Clauses pursuant to Art. 46 GDPR. More: <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-mist transition-colors">vercel.com/legal/privacy-policy</a>
          </p>
          <p>
            <span className="text-spark">Supabase Inc.</span> — database. The instance runs in
            <strong className="text-spark font-normal"> EU West (Frankfurt, Germany)</strong>,
            within the EU. More: <a href="https://supabase.com/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-mist transition-colors">supabase.com/privacy</a>
          </p>
        </section>

        {/* Kein Tracking */}
        <section className="space-y-3">
          <h2 className="font-sans text-[12px] tracking-[0.3em] text-mist uppercase">
            Tracking & Analytics
          </h2>
          <p>
            We use no tracking tools, analytics services, or social-media pixels. Your visit is
            not profiled or shared with advertising networks.
          </p>
        </section>

        {/* Rechte */}
        <section className="space-y-3">
          <h2 className="font-sans text-[12px] tracking-[0.3em] text-mist uppercase">
            Your rights
          </h2>
          <p>
            You have the right to access, correct, delete, restrict processing of, and receive
            your data (Arts. 15–20 GDPR). You may object to processing based on legitimate interests for reasons relating to your particular situation (Art. 21 GDPR). Contact{' '}
            {contactEmail ? <><a href={`mailto:${contactEmail}`} className="text-spark underline underline-offset-2">{contactEmail}</a>.</> : 'SOUS SOL directly.'}
          </p>
          <p>
            You may also lodge a complaint with the Austrian Data Protection Authority:{' '}
            <a href="https://www.dsb.gv.at" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-mist transition-colors">dsb.gv.at</a>
          </p>
        </section>

        <section className="border-t border-white/5 pt-8">
          <p className="font-sans text-[12px] text-white/50">
            Last updated: December 2026
          </p>
        </section>

      </div>
    </main>
  )
}
