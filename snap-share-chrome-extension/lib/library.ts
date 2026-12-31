export type Shot = {
  id: string
  code?: string
  name: string
  created: number
  bytes: number
  favorite: boolean
  folder: string
  protected?: boolean
  shared: boolean
  expires: number
  trashed: boolean
}

export function visible(shot: Shot, now = Date.now()) {
  return !shot.trashed && shot.shared && (!shot.expires || shot.expires > now)
}

export function edit(shot: Shot, changes: Partial<Shot>): Shot {
  const next = {...shot}
  if (typeof changes.name === 'string' && changes.name.trim()) next.name = changes.name.trim().slice(0,100)
  if (typeof changes.folder === 'string') next.folder = changes.folder.trim().slice(0,60)
  if (typeof changes.favorite === 'boolean') next.favorite = changes.favorite
  if (Number.isSafeInteger(changes.expires) && Number(changes.expires) >= 0) next.expires = Number(changes.expires)
  if (typeof changes.shared === 'boolean') next.shared = changes.shared
  if (typeof changes.trashed === 'boolean') next.trashed = changes.trashed
  if (next.trashed) next.shared = false
  return next
}
