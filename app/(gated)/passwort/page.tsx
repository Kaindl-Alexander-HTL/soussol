import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { SetPasswordForm } from '@/components/SetPasswordForm'
import { getCurrentMember, hasArchiveAccess } from '@/lib/member'
import { supabaseAdmin } from '@/lib/supabase/admin'

export const metadata: Metadata = { title: 'Passwort — SOUS SOL', robots: { index: false, follow: false } }

export default async function PasswordPage() {
  const member = await getCurrentMember()
  if (!hasArchiveAccess(member)) redirect('/enter')
  const { data } = await supabaseAdmin.from('members').select('password_hash').eq('id', member!.id).single()

  return <SetPasswordForm email={member!.email} hasPassword={Boolean(data?.password_hash)} />
}
