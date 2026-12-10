import { getAdminUser } from '@/lib/admin'
import { redirect } from 'next/navigation'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'
import { GatedNav } from '@/components/GatedNav'

export default async function GatedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [member, admin] = await Promise.all([getCurrentMember(), getAdminUser()])
  if (!hasArchiveAccess(member)) redirect('/enter')

  return (
    <div className="min-h-screen bg-ink">
      <GatedNav memberName={member!.name} isAdmin={!!admin} />
      <main className="pb-16 sm:pb-0">{children}</main>
    </div>
  )
}
