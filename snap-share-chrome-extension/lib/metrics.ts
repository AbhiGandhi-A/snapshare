import 'server-only'

import { configured as firebaseConfigured, firebaseDatabase } from '@/lib/firebase-admin'

export const events = ['screenshot', 'upload', 'copy', 'download', 'upload_failed', 'capture_failed']
export const configured = firebaseConfigured

export const dayKey = (offset = 0) => new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10)

export async function incrementEvent(date: string, event: string) {
  const ref = firebaseDatabase().ref(`analytics/events/${date}/${event}`)
  await ref.transaction(value => (typeof value === 'number' ? value : 0) + 1)
}

export async function incrementEventRate(user: string, limit: number, windowSeconds: number) {
  const ref = firebaseDatabase().ref(`admin/eventRate/${user}`)
  const now = Date.now()
  const expiresAt = now + windowSeconds * 1000
  const result = await ref.transaction(value => {
    const current = value as {count?: number, expiresAt?: number} | null
    if (!current || typeof current.expiresAt !== 'number' || current.expiresAt <= now) return {count: 1, expiresAt}
    const count = typeof current.count === 'number' ? current.count : 0
    if (count >= limit) return {count: limit + 1, expiresAt: current.expiresAt}
    return {count: count + 1, expiresAt: current.expiresAt}
  })
  if (!result.committed || (result.snapshot.val() as {count: number}).count > limit) {
    throw new Error('Rate limit exceeded')
  }
}

export async function pruneAnalytics() {
  const cutoff = dayKey(31)
  const root = firebaseDatabase().ref('analytics/events')
  const snapshot = await root.get()
  const updates: Record<string, null> = {}
  snapshot.forEach(child => {
    if (child.key && child.key < cutoff) updates[child.key] = null
  })
  if (Object.keys(updates).length) await root.update(updates)
}

export async function report(days: number) {
  const dates = Array.from({length: days}, (_, i) => dayKey(days - i - 1))
  await pruneAnalytics()
  const snapshots = await Promise.all(dates.map(date =>
    firebaseDatabase().ref(`analytics/events/${date}`).get()))
  const daily = snapshots.map((snapshot, i) => {
    const values = snapshot.val() as Record<string, number> | null
    return {date: dates[i], values: events.map(event => Number(values?.[event] || 0))}
  })
  return {daily, totals: events.map((_, i) => daily.reduce((n, day) => n + day.values[i], 0))}
}
