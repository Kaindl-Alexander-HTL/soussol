import { type NextRequest } from 'next/server'
import { z } from 'zod'
import { receiveWithdrawal } from '@/lib/email'
import { checkRateLimits, rateLimited, rateLimitUnavailable } from '@/lib/rate-limit'
import { readJsonBody } from '@/lib/request-body'

const field = z.string().trim().min(1).max(200).regex(/^[^\r\n]+$/)
const schema = z.object({ name: field, reference: field, email: z.string().trim().email().max(254) })

export async function POST(request: NextRequest) {
  const received = new Date().toISOString()
  const parsed = schema.safeParse(await readJsonBody(request, 4096).catch(() => null))
  if (!parsed.success) return Response.json({ error: 'Check the details and email address.' }, { status: 400 })
  const { name, reference, email } = parsed.data
  try {
    const limit = await checkRateLimits(request, [
      { bucket: 'withdraw:ip', maxRequests: 12, windowSeconds: 600 },
      { bucket: 'withdraw:email', identity: email, maxRequests: 5, windowSeconds: 600 },
    ])
    if (!limit.allowed) return rateLimited(limit.retryAfter)
  } catch {
    return rateLimitUnavailable()
  }
  try {
    const confirmed = await receiveWithdrawal(name, reference, email, received)
    return Response.json({ received, confirmed })
  } catch {
    return Response.json({ error: 'Could not deliver the notice.' }, { status: 503 })
  }
}
