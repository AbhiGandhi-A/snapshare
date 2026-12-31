import {member} from '@/lib/member'
import {owner, library, photo, validId} from '@/lib/r2'
import {visible} from '@/lib/library'

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('id') || ''
  const missing = () => new Response(null,{status:404})
  if (!validId.test(id)) return missing()
  const user = id.slice(0,64)
  const index = await library(user)
  const shot = index.shots.find(item=>item.id===id)
  if (!shot || index.deleting) return missing()
  if (!visible(shot)) {
    const session = await member()
    if (!session || owner(session.uid)!==user) return missing()
  }
  const result = await photo(id)
  if (!result.ok) return missing()
  return new Response(result.body,{headers:{
    'Content-Type':'image/png','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin'
  }})
}
