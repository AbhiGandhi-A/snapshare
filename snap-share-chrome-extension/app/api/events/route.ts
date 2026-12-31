import { createHash } from 'node:crypto'
import { configured, dayKey, events, redis } from '@/lib/metrics'

export async function POST(request: Request) {
  if (!configured) return new Response(null, {status: 503})
  const origin = request.headers.get('origin') || ''
  if (!/^chrome-extension:\/\/[a-p]{32}$/.test(origin) ||
      (process.env.EXTENSION_ID && origin !== 'chrome-extension://' + process.env.EXTENSION_ID))
    return new Response(null, {status: 403})
  if (!request.headers.get('content-type')?.startsWith('application/json') ||
      !(Number(request.headers.get('content-length')) <= 256 && request.headers.has('content-length')))
    return new Response(null, {status: 400})
  const {event, id} = await request.json().catch(() => null) ?? {}
  if (!events.includes(event) || typeof id !== 'string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))
    return new Response(null, {status: 400})

  const user = createHash('sha256').update(id).digest('hex')
  const date = dayKey()
  const key = 'ss:events:' + date
  const users = 'ss:users:' + date
  const ttl = 32 * 86400
  try {
    const limit = 'ss:rate:' + user
    const [requests] = await redis(['INCR', limit], ['EXPIRE', limit, 60, 'NX'])
    if (Number(requests) > 120) return new Response(null, {status: 429})
    await redis(['HINCRBY', key, event, 1], ['PFADD', users, user],
      ['EXPIRE', key, ttl], ['EXPIRE', users, ttl])
  } catch {
    return new Response(null, {status: 503})
  }
  const secret = process.env.GA_API_SECRET
  if (secret) {
    const params = new URLSearchParams({measurement_id: 'G-0XY09Q5B8Z', api_secret: secret})
    await fetch('https://www.google-analytics.com/mp/collect?' + params, {
      method: 'POST', signal: AbortSignal.timeout(3000),
      body: JSON.stringify({client_id: user.slice(0, 32), events: [{name: 'extension_' + event}]}),
    }).catch(() => undefined)
  }
  return new Response(null, {status: 204})
}
