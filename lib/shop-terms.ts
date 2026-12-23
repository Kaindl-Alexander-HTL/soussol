import { LEGAL_ADDRESS as seller } from '@/lib/legal'

export const sellerAddress = `${seller.name}, ${seller.street}, ${seller.postalCode} ${seller.city}, ${seller.country}`

export function shopTerms(email: string | null) {
  const contact = email ? `${sellerAddress} · ${email}` : sellerAddress
  return [
    ['Seller and order', `SOUS SOL is operated by ${contact}. Phone: ${seller.phone}. Check the items and quantities in your cart and correct any errors before paying through Stripe. Prices are final in euros, including any applicable taxes. Your order is confirmed by email after payment. Collection is at the next SOUS SOL event, with no shipping charge. Statutory warranty rights apply to defective goods.`],
    ['Right of withdrawal', `As a consumer buying goods online, you may withdraw without giving a reason within 14 days of receiving the goods. For separate deliveries of one order, the period starts when you or a person you designate other than the carrier receives the last item. Send a clear statement to ${contact} by post or email, or use the online withdrawal form. Sending your statement before the deadline is sufficient. The sample below is optional.`],
    ['Returns and refunds', `Return or hand over the goods to ${sellerAddress} within 14 days of notifying us. Dispatch before the deadline is sufficient. You bear the direct return costs. You are responsible for any loss of value only if you handled the goods beyond what was necessary to check their nature, characteristics and function. We refund all payments including any standard delivery costs within 14 days of receiving your notice, using the original payment method unless expressly agreed otherwise, at no fee. We may wait until we receive the goods or proof of dispatch, whichever comes first.`],
    ['Sample withdrawal notice', `To ${contact}. I/we hereby withdraw from the contract for the purchase of [goods]. Ordered on [date], received on [date]. Consumer name(s) and address(es) [details]. Date [date]. Signature(s) for paper notices only.`],
  ]
}
