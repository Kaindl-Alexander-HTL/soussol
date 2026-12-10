import { getAdminUser } from '@/lib/admin'
import { GatedNav } from '@/components/GatedNav'
import { PublicNav } from '@/components/PublicNav'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'

export default async function ArchiveLayout({ children }: { children: React.ReactNode }) {
  const [member, admin] = await Promise.all([getCurrentMember(), getAdminUser()])
  return (
    <div className="min-h-screen bg-ink">
      {member && hasArchiveAccess(member) ? <GatedNav memberName={member.name} isAdmin={!!admin} /> : <PublicNav isAdmin={!!admin} />}
      <main className="pb-16 sm:pb-0">{children}</main>
    </div>
  )
}
