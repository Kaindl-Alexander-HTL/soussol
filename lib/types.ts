export type MementoKind = 'polaroid' | 'note' | 'stamp' | 'scan' | 'strava' | 'other'

export type Memento = {
  id: string
  kind: MementoKind
  image_url: string | null
  caption: string | null
  body: string | null
  date_label: string | null
  event_id: string | null
  gallery_url?: string | null
  x: number
  y: number
  rotation: number
  scale: number
  z_index: number
  visibility: 'public' | 'outer' | 'inner'
  is_visible: boolean
}

export type MemberRole = 'surrounding' | 'outer' | 'inner'

export type Member = {
  id: string
  name: string
  email: string
  role: MemberRole
  access_token: string
  is_active: boolean
  created_at: string
}

export type ApplicationStatus = 'pending' | 'approved' | 'rejected'

export type Application = {
  id: string
  name: string
  email: string
  message: string | null
  status: ApplicationStatus
  created_at: string
}

export type TicketType = {
  id: string
  event_id: string
  name: string
  price_cents: number
  capacity_per_ticket: number
  max_tickets: number | null
  is_active: boolean
  created_at: string
}

export type TicketOrder = {
  id: string
  event_id: string
  ticket_type_id: string
  buyer_name: string
  buyer_email: string
  quantity: number
  total_amount_cents: number
  stripe_checkout_session_id: string | null
  stripe_payment_intent_id: string | null
  status: 'pending' | 'paid' | 'failed' | 'refunded'
  created_at: string
}

export type ProductStatus = 'draft' | 'teaser' | 'live' | 'sold_out'

export type Product = {
  id: string
  name: string
  description: string | null
  price_cents: number
  images: string[]
  // Photos of the piece being worn; missing until supabase/shop-model-images.sql has run.
  model_images?: string[]
  status: ProductStatus
  sort_order: number
  created_at: string
}

export type ProductVariant = {
  id: string
  product_id: string
  label: string
  stock: number | null
  is_active: boolean
  created_at: string
}

export type ShopOrderStatus = 'pending' | 'paid' | 'failed' | 'refunded' | 'picked_up'
