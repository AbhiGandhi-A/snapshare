import 'server-only'
import { cookies } from 'next/headers'
import { accounts } from './firebase-admin'

export const sessionName = 'snap_member'
export const sameOrigin = (req: Request) => req.headers.get('origin') === new URL(req.url).origin

export async function member() {
  const token = (await cookies()).get(sessionName)?.value
  if (!token) return null
  try {
    return await accounts().verifySessionCookie(token, true)
  } catch {
    return null
  }
}
