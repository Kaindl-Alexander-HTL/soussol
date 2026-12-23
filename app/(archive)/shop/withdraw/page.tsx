import Link from 'next/link'
import { BackButton } from '@/components/BackButton'
import { getLegalContactEmail } from '@/lib/legal-contact'
import { shopTerms } from '@/lib/shop-terms'
import { WithdrawalForm } from '@/components/WithdrawalForm'

export default async function WithdrawalPage() {
  const email = await getLegalContactEmail()
  return <div className="mx-auto max-w-2xl px-6 pt-28 sm:pt-36 pb-24 font-sans text-sm leading-relaxed text-ash">
    <BackButton fallback="/shop" label="Shop" />
    <h1 className="my-6 font-serif text-4xl italic text-paper">Withdraw from contract</h1>
    <p>For online goods orders. Identify your purchase by order number or describe the items and purchase date. No reason is required.</p>
    <WithdrawalForm />
    <p>You can also send your notice {email && <>to <a className="underline" href={`mailto:${email}`}>{email}</a> or </>}by post to the seller below. <Link className="underline" href="/datenschutz">Privacy policy</Link></p>
    <section id="terms" className="mt-10 scroll-mt-24 border-t border-white/20">
      {shopTerms(email).map(([title, body]) => <div key={title}>
        <h2 className="mt-8 mb-2 font-serif text-2xl italic text-paper">{title}</h2>
        <p>{body}</p>
      </div>)}
    </section>
  </div>
}
