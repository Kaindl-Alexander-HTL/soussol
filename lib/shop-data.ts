import 'server-only'

import { signGalleryMedia } from '@/lib/archive-media'
import { displayPath } from '@/lib/display-image'
import { remainingStock } from '@/lib/shop'
import { supabaseAdmin } from '@/lib/supabase/admin'
import type { Product, ProductStatus, ShopOrderStatus } from '@/lib/types'

type OrderRef = { status: string }

export type ShopVariant = { id: string; label: string; stock: number | null; is_active: boolean; remaining: number | null }
export type ShopProduct = Omit<Product, 'images' | 'model_images'> & { images: string[]; imageUrls: string[]; model_images: string[]; modelImageUrls: string[]; variants: ShopVariant[] }

// Products with variants, remaining stock and signed photo URLs (photos live in the private bucket).
export async function loadShopProducts(statuses?: ProductStatus[]): Promise<ShopProduct[]> {
  let query = supabaseAdmin
    .from('products')
    .select('*, product_variants(id, label, stock, is_active, created_at, shop_order_items(quantity, shop_orders(status)))')
    .order('sort_order')
    .order('created_at')
  if (statuses) query = query.in('status', statuses)
  const { data, error } = await query
  if (error) throw new Error(`Could not load products: ${error.message}`)

  const allPaths = (data ?? []).flatMap((product) => [...(product.images as string[]), ...((product.model_images as string[] | undefined) ?? [])])
  // Web copies, not the multi-MB originals (created on upload, see lib/display-image).
  const signed = await signGalleryMedia(allPaths.map((path) => ({ url: displayPath(path) })))
  const urlByPath = new Map(allPaths.map((path, i) => [path, signed[i].url]))

  return (data ?? []).map(({ product_variants, ...product }) => ({
    ...(product as Product),
    imageUrls: (product.images as string[]).map((path) => urlByPath.get(path) ?? '').filter(Boolean),
    model_images: (product.model_images as string[] | undefined) ?? [],
    modelImageUrls: ((product.model_images as string[] | undefined) ?? []).map((path) => urlByPath.get(path) ?? '').filter(Boolean),
    variants: [...product_variants]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((variant) => ({
        id: variant.id,
        label: variant.label,
        stock: variant.stock,
        is_active: variant.is_active,
        remaining: remainingStock(
          variant.stock,
          variant.shop_order_items.map((item: { quantity: number; shop_orders: OrderRef | OrderRef[] | null }) => {
            const order = Array.isArray(item.shop_orders) ? item.shop_orders[0] : item.shop_orders
            return { quantity: item.quantity, status: (order?.status ?? 'failed') as ShopOrderStatus }
          }),
        ),
      })),
  }))
}
