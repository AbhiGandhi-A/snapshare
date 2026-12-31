'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { configured } from '@/lib/metrics'
import { firebaseDatabase } from '@/lib/firebase-admin'

const path = '/admin-dashboard'
const cookie = 'snap_admin'
const hash = 'f0b3acb963c2626c48f5a3170199e02a6ae4aadd2a39f0bb6fd7888f23c68257ecde9e9974a2da0234ea869729e5669ed8dc7ca26d367ffa0b76f4ba73c60919'

export async function login(data: FormData) {
  if (!configured) redirect(path + '?error=setup')
  const password = String(data.get('password'))
  const jar = await cookies()
  let error = 'invalid'
  try {
    const bucket = Math.floor(Date.now() / 300000)
    const rateRef = firebaseDatabase().ref(`admin/loginRate/${bucket}`)
    const result = await rateRef.transaction(value => (typeof value === 'number' ? value : 0) + 1)
    const attempt = Number(result.snapshot.val())
    if (attempt > 15) error = 'limit'
    else if (data.get('username') === 'abhi' && password.length <= 128) {
      const key = await new Promise<Buffer>((resolve, reject) =>
        scrypt(password, 'SnapShare-7cad4684e27d4563', 64, {N: 131072, maxmem: 256*1024*1024},
          (err, result) => err ? reject(err) : resolve(result)))
      if (timingSafeEqual(key, Buffer.from(hash, 'hex'))) {
        const token = randomUUID()
        await firebaseDatabase().ref(`admin/sessions/${token}`).set({expiresAt: Date.now() + 14400000})
        jar.set(cookie, token, {httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path, maxAge: 14400})
        error = ''
      }
    }
  } catch { error = 'setup' }
  redirect(error ? path + '?error=' + error : path)
}

export async function authenticated() {
  const token = (await cookies()).get(cookie)?.value
  if (!token || !configured) return false
  const sessionRef = firebaseDatabase().ref(`admin/sessions/${token}`)
  const snapshot = await sessionRef.get()
  const session = snapshot.val() as {expiresAt?: number} | null
  if (session && typeof session.expiresAt === 'number' && session.expiresAt > Date.now()) return true
  if (snapshot.exists()) await sessionRef.remove()
  return false
}

export async function logout() {
  const jar = await cookies()
  const token = jar.get(cookie)?.value
  jar.set(cookie, '', {path, maxAge: 0})
  if (token) await firebaseDatabase().ref(`admin/sessions/${token}`).remove().catch(() => {})
  redirect(path)
}
