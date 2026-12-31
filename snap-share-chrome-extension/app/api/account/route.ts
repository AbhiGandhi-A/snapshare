import {accounts} from '@/lib/firebase-admin'
import {member,sameOrigin} from '@/lib/member'
import {owner,library,modify,removePhoto,removeIndex} from '@/lib/r2'
import {edit} from '@/lib/library'

const deny = () => new Response(null,{status:401})
export async function GET() {
  const session = await member()
  if (!session) return deny()
  const [user,index] = await Promise.all([accounts().getUser(session.uid), library(owner(session.uid))])
  return Response.json({name:user.displayName || '', email:user.email, avatar:user.photoURL || '',
    password:user.providerData.some(p=>p.providerId==='password'),shots:index.shots},
    {headers:{'Cache-Control':'no-store'}})
}

export async function POST(req:Request) {
  if (!sameOrigin(req)) return deny()
  const session = await member()
  if (!session) return deny()
  const {action,ids,changes,name,avatar} = await req.json()
  const user = owner(session.uid)
  if (action==='profile') {
    if (typeof name!=='string' || typeof avatar!=='string' || (avatar && !/^https:\/\//.test(avatar))) {
      return new Response(null,{status:400})
    }
    await accounts().updateUser(session.uid,{displayName:name.trim().slice(0,80)||null,photoURL:avatar||null})
  } else if (action==='deleteAccount') {
    if (Date.now()/1000-session.auth_time>300) return new Response(null,{status:428})
    const index = await modify(user,current=>{current.deleting=true},true)
    for (const shot of index.shots) await removePhoto(shot.id)
    await removeIndex(user)
    await accounts().deleteUser(session.uid)
  } else if (action==='edit' && Array.isArray(ids) && changes) {
    await modify(user,current=>{
      current.shots=current.shots.map(shot=>ids.includes(shot.id)?edit(shot,changes):shot)
    })
  } else if (action==='purge' && Array.isArray(ids)) {
    const index = await library(user)
    const targets = index.shots.filter(s=>s.trashed && ids.includes(s.id))
    for (const shot of targets) await removePhoto(shot.id)
    await modify(user,current=>{
      current.shots=current.shots.filter(s=>!targets.some(t=>t.id===s.id))
    })
  } else return new Response(null,{status:400})
  return Response.json({ok:true})
}
