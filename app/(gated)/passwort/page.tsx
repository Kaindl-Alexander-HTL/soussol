import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { verifyResetCookie } from '@/lib/access-cookie'
import { SetPasswordForm } from '@/components/SetPasswordForm'
import { RESET_COOKIE, getCurrentMember, hasArchiveAccess } from '@/lib/member'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const metadata: Metadata = { title: 'Password — SOUS SOL', robots: { index: false, follow: false } }

export default async function PasswordPage() {
  const member = await getCurrentMember()
  if (!hasArchiveAccess(member)) redirect('/enter')
  const { data } = await supabaseAdmin.from('members').select('password_hash').eq('id', member!.id).single()

  const recovering = verifyResetCookie((await cookies()).get(RESET_COOKIE)?.value, member!.id)

  return (
    <SetPasswordForm
      email={member!.email}
      hasPassword={Boolean(data?.password_hash)}
      needsCurrent={Boolean(data?.password_hash) && !recovering}
    />
  )
}
