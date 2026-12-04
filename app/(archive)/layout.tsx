import { GatedNav } from '@/components/GatedNav'
import { PublicNav } from '@/components/PublicNav'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'

export default async function ArchiveLayout({ children }: { children: React.ReactNode }) {
  const member = await getCurrentMember()
  return (
    <div className="min-h-screen bg-ink">
      {member && hasArchiveAccess(member) ? <GatedNav memberName={member.name} /> : <PublicNav />}
      <main className="pb-16 sm:pb-0">{children}</main>
    </div>
  )
}
