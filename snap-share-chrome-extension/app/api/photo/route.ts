import {matchesPassword} from '@/lib/share-password'
import {incrementEventRate} from '@/lib/metrics'
import {member,sameOrigin} from '@/lib/member'
import {owner, library, photo, validId, resolveCode} from '@/lib/r2'
import {visible} from '@/lib/library'
import sharp from 'sharp'

export function GET(req:Request) { return serve(req) }
export function POST(req:Request) {
  if (!sameOrigin(req)) return new Response(null,{status:403})
  return serve(req)
}

async function serve(req: Request) {
  const key = new URL(req.url).searchParams.get('id') || ''
  const missing = () => new Response(null,{status:404})
  const accountRequest=validId.test(key)
  const id=accountRequest ? key : await resolveCode(key)
  if (!id) return missing()
  const user = id.slice(0,64)
  const index = await library(user)
  const shot = index.shots.find(item=>item.id===id)
  if (!shot || index.deleting) return missing()
  const lock = index.locks?.[id]
  if (!visible(shot) || shot.protected || lock) {
    const session = await member()
    if (!accountRequest || !session || owner(session.uid)!==user) {
      if (!visible(shot) || !lock) return missing()
      const locked = async () => {
        if (req.method==='POST' || accountRequest) return new Response(null,{status:401,headers:{'Cache-Control':'no-store'}})
        const result=await photo(id)
        if (!result.ok) return missing()
        const preview=await sharp(Buffer.from(await result.arrayBuffer()))
          .resize({width:480,withoutEnlargement:true})
          .blur(24)
          .png()
          .toBuffer()
        return new Response(preview,{status:401,headers:{
          'Content-Type':'image/png','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'
        }})
      }
      if (req.method!=='POST') return locked()
      try {
        await incrementEventRate('unlock-'+id,10,60)
      } catch {
        return new Response(null,{status:429})
      }
      const {password} = await req.json().catch(()=>({})) || {}
      if (typeof password!=='string' || password.length>128 || !await matchesPassword(password,lock)) return locked()
    }
  }
  const result = await photo(id)
  if (!result.ok) return missing()
  return new Response(result.body,{headers:{
    'Content-Type':'image/png','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin'
  }})
}
