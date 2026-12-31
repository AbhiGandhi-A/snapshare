import 'server-only'

export const events = ['screenshot', 'upload', 'copy', 'download', 'upload_failed', 'capture_failed']
export const configured = !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN)

export async function redis(...commands: (string | number)[][]) {
  const response = await fetch(process.env.UPSTASH_REDIS_REST_URL + '/pipeline', {
    method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(4000),
    headers: { Authorization: 'Bearer ' + process.env.UPSTASH_REDIS_REST_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  })
  if (!response.ok) throw new Error('Metrics unavailable')
  const rows: {result: unknown, error?: string}[] = await response.json()
  return rows.map(row => {
    if (row.error) throw new Error('Metrics command failed')
    return row.result
  })
}

export const dayKey = (offset = 0) => new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10)

export async function report(days: number) {
  const dates = Array.from({length: days}, (_, i) => dayKey(days - i - 1))
  const [unique, ...counts] = await redis(
    ['PFCOUNT', ...dates.map(date => 'ss:users:' + date)],
    ...dates.map(date => ['HMGET', 'ss:events:' + date, ...events]),
  )
  const daily = counts.map((row, i) => ({date: dates[i], values: (row as unknown[]).map(Number)}))
  return {unique: Number(unique), daily, totals: events.map((_, i) => daily.reduce((n, day) => n + day.values[i], 0))}
}
