'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { configured, redis } from '@/lib/metrics'

const path = '/admin-dashboard'
const cookie = 'snap_admin'
const hash = 'f0b3acb963c2626c48f5a3170199e02a6ae4aadd2a39f0bb6fd7888f23c68257ecde9e9974a2da0234ea869729e5669ed8dc7ca26d367ffa0b76f4ba73c60919'

export async function login(data: FormData) {
  if (!configured) redirect(path + '?error=setup')
  const password = String(data.get('password'))
  const jar = await cookies()
  let error = 'invalid'
  try {
    const limit = 'ss:login:' + Math.floor(Date.now() / 300000)
    const [attempt] = await redis(['INCR', limit], ['EXPIRE', limit, 300])
    if (Number(attempt) > 15) error = 'limit'
    else if (data.get('username') === 'abhi' && password.length <= 128) {
      const key = await new Promise<Buffer>((resolve, reject) =>
        scrypt(password, 'SnapShare-7cad4684e27d4563', 64, {N: 131072, maxmem: 256*1024*1024},
          (err, result) => err ? reject(err) : resolve(result)))
      if (timingSafeEqual(key, Buffer.from(hash, 'hex'))) {
        const token = randomUUID()
        await redis(['SET', 'ss:session:' + token, '1', 'EX', 14400])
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
  const [exists] = await redis(['EXISTS', 'ss:session:' + token])
  return exists === 1
}

export async function logout() {
  const jar = await cookies()
  const token = jar.get(cookie)?.value
  jar.set(cookie, '', {path, maxAge: 0})
  if (token) await redis(['DEL', 'ss:session:' + token]).catch(() => {})
  redirect(path)
}
