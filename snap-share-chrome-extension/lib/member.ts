import 'server-only'
import { cookies } from 'next/headers'
import { accounts } from './firebase-admin'

export const sessionName = 'snap_member'
export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin')
  const extension = process.env.NEXT_PUBLIC_SNAPSHARE_EXTENSION_ID || 'amnfaegbpkdkhofcgbhckeaijmbmlfgd'
  return origin === new URL(req.url).origin || origin === 'chrome-extension://'+extension
}

export async function member() {
  const token = (await cookies()).get(sessionName)?.value
  if (!token) return null
  try {
    return await accounts().verifySessionCookie(token, true)
  } catch {
    return null
  }
}
