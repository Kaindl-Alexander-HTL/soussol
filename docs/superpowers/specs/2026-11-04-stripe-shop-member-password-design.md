# Stripe completion, merch shop, member password login — plan

Status: all questions answered, waiting for Alex's approval.
Three projects, built in this order. Each is its own commit/PR.

---

## 1. Finish Stripe ticketing (branch `feature/stripe-integration`)

What exists (uncommitted): `lib/stripe.ts`, `lib/tickets.ts`, `app/api/tickets/checkout`,
`app/api/tickets/webhook`, `TicketPurchaseForm`, `TicketTypesManager`,
`supabase/stripe-integration.sql`, `tests/tickets.test.ts`. Checkout reserves seats via
`reserve_ticket_order`, the webhook fulfils via `fulfill_ticket_order` and sends emails with `after()`.

Remaining work:
1. Run `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build` → fix whatever fails.
2. End-to-end test locally with `stripe listen --forward-to localhost:3000/api/tickets/webhook`
   and test card 4242…: order `pending` → `paid`, both mails arrive, cancel → `failed`,
   expired session frees the seats.
3. Admin view: list ticket orders per event (name, email, quantity, status, amount) so the door has a guest list.
4. Webhook handling: also return 500 on DB errors (today a failed `fail`/`refund` update is
   swallowed and Stripe won't retry).
5. Deploy checklist: run `supabase/stripe-integration.sql` on prod (nbproemdzuqutitjdzri),
   set `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` in Vercel, create the webhook endpoint in the
   Stripe dashboard for the 5 handled events, do one live test purchase and refund it.

Done when: one test purchase works locally and on prod, and refund flips the order to `refunded`.

---

## 2. Merch shop ("Take your pick" look)

### Look (from the reel Alex shared)
Full-screen page with header + big headline, a horizontal **swipeable card carousel** (centre card big,
neighbours scaled down/faded), each card = product photo + name. Swipe / drag / arrow keys on desktop.
Tap a card → detail sheet: more photos, price, size picker, "In den Warenkorb"/"Kaufen".
Locked/pixelated cards = pieces that aren't released yet (show a lock, no buy button) — a "drop" teaser.
Built with CSS scroll-snap + a little JS for the scale effect; no carousel library.

### Data (new migration `supabase/shop.sql`)
- `products`: id, slug, name, description, price_cents, images (text[] storage paths),
  status (`draft` | `teaser` | `live` | `sold_out`), sort_order.
- `product_variants`: id, product_id, label (e.g. "M"), stock (int, null = unlimited).
- `shop_orders`: id, member_id (fk `members`), buyer name/email (copied from member), total_cents, stripe session/payment intent ids,
  status (`pending` | `paid` | `failed` | `refunded` | `picked_up`). No shipping address.
- `shop_order_items`: order_id, variant_id, quantity, unit_price_cents.
- RPC `reserve_shop_order` decrements stock atomically (same pattern as tickets); expired/failed
  checkout puts stock back.

### Flow
Shop lives at `app/(gated)/shop` → the existing gated layout already redirects non-members to `/enter`
(`getCurrentMember` + `hasArchiveAccess`, i.e. roles `outer`/`inner`). Link added to `GatedNav`.
Cart in `localStorage` → `POST /api/shop/checkout`, which **re-checks the member cookie server-side**
(403 otherwise), takes name/email from the member record (no form fields), re-reads prices from DB,
never trusts the client) → Stripe Checkout (`mode: 'payment'`) → webhook. Reuse the existing webhook route and dispatch on
`metadata.kind = 'ticket' | 'shop'` so there is only one Stripe endpoint/secret.
Mails: order confirmation to buyer, notification to admin (existing Resend setup, sent via `after()`).

### Admin
`/admin/shop`: create/edit products, upload photos (Supabase Storage, like the gallery), set variants
and stock, set status; **pickup list** of paid orders (name, items, sizes) with "abgeholt" button,
printable/phone-friendly for the door.

Done when: a product can be created in admin, appears in the carousel, can be bought with a test card,
stock goes down, both mails arrive.

---

## 3. Member password login

Today: members get an `access_token` by mail, enter it at `/enter` (or click the link), get a
signed `sous_pass` cookie for one year. The code never changes, so a forwarded mail = permanent access.

New flow:
1. First login with the code as today → afterwards page asks "Passwort festlegen" (can skip once, nudged again).
2. Setting a password stores `members.password_hash` (Node `crypto.scrypt`, salt per user, no new
   dependency) and **rotates `access_token`** → the old code in the mail is dead.
3. From then on `/enter` shows email + password. Rate-limited like `verify-code`.
4. "Passwort vergessen" = existing `/api/recover-access`: mails a fresh **one-time** code
   (new column `access_token_expires_at`, 30 min); using it lets the member set a new password.
5. Admin keeps "Zugang neu senden" (rotates code, clears nothing else).

Schema: `members.password_hash text null`, `members.password_set_at timestamptz null`,
`members.cookie_version int default 1` (put into the signed cookie; bump it on password change →
all old cookies stop working; requires a small change in `lib/access-cookie.ts`).

Tests: hash/verify round trip, wrong password, code rotation, expired one-time code, cookie version mismatch.

Done when: a member logs in with code, sets a password, the old code no longer works, login with
email+password works, and "Passwort vergessen" recovers access.

---

## 4. My calls (change any of them)
- Order: tickets → shop → password login.
- One Stripe webhook for tickets and shop.
- No Stripe Products/Prices objects; prices live in Supabase and go to Checkout as `price_data`
  (same as tickets today).
- Password hashing with built-in `crypto.scrypt`, not Supabase Auth (Supabase Auth stays admin-only).
- Carousel hand-built, no library.

## 5. Open questions — only Alex can answer
1. ~~Raffle or shop?~~ **Decided (Alex, 2026-11-04): normal shop.** Hidden/pixelated pieces are
   only "coming soon" teasers; no raffle, no chance-based mechanic.
2. ~~Delivery?~~ **Decided (Alex, 2026-11-04): pickup at the event.** No shipping, no address in
   Checkout. Confirmation mail says "Abholung beim nächsten SOUS SOL Event" + order number to show at
   the door. (My call: not tied to a specific event — any upcoming event.)
3. ~~Who can buy?~~ **Decided (Alex, 2026-11-04): members only.** (My call: same rule as the archive,
   roles `outer`/`inner`; `surrounding` can't see the shop.)
4. ~~Products at launch?~~ **Decided (Alex, 2026-11-04): Tim creates everything himself in admin.**
   So no fixed catalogue: any number of products, variants are free text (S/M/L, "One Size", …), each
   with its own stock. Tim needs an admin login: Supabase Auth user + his address in `ADMIN_EMAILS`.
   Note: the comment in `lib/admin.ts` calls `ADMIN_EMAILS` "view only", but the code gives them the same
   write access as `ADMIN_EMAIL` — so Tim can edit without changes. No new permission system.

All open questions answered — plan ready for approval.
