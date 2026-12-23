import { redirect } from 'next/navigation'
import { getAdminUser } from '@/lib/admin'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { AdminNav } from '@/components/admin/AdminNav'

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Prüft nicht nur "eingeloggt", sondern auch "in ADMIN_EMAILS".
  const user = await getAdminUser()

  if (!user) redirect('/admin/login')

  // Badges in the navigation: what waits on the admin.
  const [{ count: applications }, { count: pickups }] = await Promise.all([
    supabaseAdmin.from('applications').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    supabaseAdmin.from('shop_orders').select('*', { count: 'exact', head: true }).eq('status', 'paid'),
  ])

  return (
    <div className="min-h-screen bg-ink">
      <AdminNav badges={{ applications: applications ?? 0, pickups: pickups ?? 0 }} />
      <main className="px-5 pt-8 pb-28 sm:px-10 lg:ml-60 lg:px-14 lg:py-14 xl:px-20">{children}</main>
    </div>
  )
}
