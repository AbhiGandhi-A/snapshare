import { cookies } from 'next/headers'
import { accounts } from '@/lib/firebase-admin'
import { member, sameOrigin, sessionName } from '@/lib/member'

export async function GET() {
  return Response.json({signedIn: !!await member()}, {headers:{'Cache-Control':'no-store'}})
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response(null,{status:403})
  const {token, remember} = await req.json()
  try {
    const auth = accounts()
    const user = await auth.verifyIdToken(token,true)
    if (!user.email_verified || !['password','google.com'].includes(user.firebase.sign_in_provider)
      || Date.now()/1000-user.auth_time > 300) return new Response(null,{status:403})
    const maxAge = remember ? 1209600 : 43200
    const value = await auth.createSessionCookie(token,{expiresIn:maxAge*1000})
    const jar = await cookies()
    jar.set(sessionName,value,{httpOnly:true,secure:process.env.NODE_ENV==='production',
      path:'/',sameSite:'lax',maxAge:remember ? maxAge : undefined})
    return Response.json({ok:true})
  } catch {
    return new Response(null,{status:401})
  }
}

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return new Response(null,{status:403})
  const jar = await cookies()
  jar.delete(sessionName)
  return Response.json({ok:true})
}
