import { getAdminUser } from '@/lib/admin'
import { GatedNav } from '@/components/GatedNav'
import { PublicNav } from '@/components/PublicNav'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'

export default async function EventsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [member, admin] = await Promise.all([getCurrentMember(), getAdminUser()])

  return (
    <div className="min-h-screen bg-ink">
      {/* Members get the same navigation everywhere, so tabs never move between sections. */}
      {member && hasArchiveAccess(member) ? <GatedNav memberName={member.name} isAdmin={!!admin} /> : <PublicNav isAdmin={!!admin} />}
      <main className={member && hasArchiveAccess(member) ? 'pb-16 sm:pb-0' : undefined}>{children}</main>
    </div>
  )
}
