import {createHash, createHmac, randomBytes} from 'node:crypto'
import type {Shot} from './library'

const hash = (data: string | Buffer) => createHash('sha256').update(data).digest('hex')
const mac = (key: string | Buffer, data: string) => createHmac('sha256',key).update(data).digest()
export const owner = (uid: string) => hash(uid)
export const validId = /^[a-f0-9]{96}$/
export type Library = { shots: Shot[], locks?: Record<string,string>, deleting?: boolean }

// Only server-generated URL-safe identifiers and fixed paths enter the canonical URI.
async function object(method: 'GET'|'PUT'|'DELETE', key: string, data?: Buffer, condition?: Record<string,string>) {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim()
  const bucket = process.env.CLOUDFLARE_BUCKET_NAME?.trim()
  const access = process.env.CLOUDFLARE_ACCESS_KEY_ID?.trim()
  const secret = process.env.CLOUDFLARE_SECRET_ACCESS_KEY?.trim()
  if (!account || !bucket || !access || !secret || !/^[a-f0-9]{32}$/.test(account) || !/^[a-z0-9-]+$/.test(bucket)) {
    throw new Error('R2 configuration missing or invalid')
  }
  const host = account+'.r2.cloudflarestorage.com'
  const path = '/'+bucket+'/snapshare/v1/'+key
  const date = new Date().toISOString().replace(/[:-]|\.\d{3}/g,'')
  const day = date.slice(0,8)
  const scope = day+'/auto/s3/aws4_request'
  const digest = hash(data ?? '')
  const signed = 'host;x-amz-content-sha256;x-amz-date'
  const canonical = [method,path,'','host:'+host,'x-amz-content-sha256:'+digest,'x-amz-date:'+date,'',signed,digest].join('\n')
  const signingKey = mac(mac(mac(mac('AWS4'+secret,day),'auto'),'s3'),'aws4_request')
  const signature = mac(signingKey,['AWS4-HMAC-SHA256',date,scope,hash(canonical)].join('\n')).toString('hex')
  const response = await fetch('https://'+host+path,{
    method, cache:'no-store', redirect:'error', body:data ? new Uint8Array(data) : undefined,
    headers:{...condition,'x-amz-date':date,'x-amz-content-sha256':digest,
      Authorization:`AWS4-HMAC-SHA256 Credential=${access}/${scope}, SignedHeaders=${signed}, Signature=${signature}`}
  })
  if (!response.ok && !(method==='GET' && response.status===404) && !(condition && response.status===412)) {
    // R2 error bodies may contain request details. Only log known error names.
    const xml = await response.text().catch(()=>'')
    const code = xml.match(/<Code>([A-Za-z0-9]+)<\/Code>/)?.[1]
    const known = ['AccessDenied','InvalidAccessKeyId','SignatureDoesNotMatch','RequestTimeTooSkewed',
      'InvalidToken','ExpiredToken','AuthorizationHeaderMalformed','NoSuchBucket','InvalidRequest']
    const reason = code && known.includes(code) ? code : 'UnknownError'
    throw new Error(`R2 request failed: ${response.status} ${reason} (${method})`)
  }
  return response
}

async function read(user: string) {
  const result = await object('GET',user+'/index.json')
  if (result.status===404) return {library:{shots:[]} as Library, etag:null}
  const etag = result.headers.get('etag')
  if (!etag) throw new Error('Missing R2 version')
  return {library:await result.json() as Library,etag}
}

export async function library(user: string) {
  return (await read(user)).library
}

// Retry on a concurrent upload or edit from another device.
export async function modify(user: string, update: (current: Library)=>void, deleting=false) {
  for (let attempt=0;attempt<5;attempt++) {
    const {library,etag} = await read(user)
    if (library.deleting && !deleting) throw new Error('Account deletion in progress')
    update(library)
    const result = await object('PUT',user+'/index.json',Buffer.from(JSON.stringify(library)),
      etag ? {'If-Match':etag} : {'If-None-Match':'*'})
    if (result.ok) return library
  }
  throw new Error('Concurrent edits. Retry.')
}

// A 72-bit public code hides the account prefix. The photo endpoint still
// checks the current library entry on every request, including password POSTs.
export const validCode = /^[A-Za-z0-9_-]{12}$/
export const legacyCode = /^[A-Za-z0-9_-]{16}$/
const previousCode = (id:string) => createHash('sha256').update(id).digest('base64url').slice(0,16)
export const shareCode = (id:string) => previousCode(id).slice(0,12)
const linkKey = (code:string) => 'links/'+code

export async function resolveCode(code:string) {
  if (!validCode.test(code) && !legacyCode.test(code)) return null
  const response = await object('GET',linkKey(code))
  if (!response.ok) return null
  const id = await response.text()
  return validId.test(id) && previousCode(id).startsWith(code) ? id : null
}

async function reserveCode(id:string) {
  const code=shareCode(id)
  const result=await object('PUT',linkKey(code),Buffer.from(id),{'If-None-Match':'*'})
  if (!result.ok && await resolveCode(code)!==id) throw new Error('Share code unavailable')
  return code
}

// Only create mappings for existing screenshots, never arbitrary incoming IDs.
export async function shortenExisting(id:string) {
  if (!validId.test(id)) return null
  const index=await library(id.slice(0,64))
  const shot=index.shots.find(s=>s.id===id)
  if (!shot || index.deleting) return null
  if (shot.code===shareCode(id)) return shot.code
  const code=shareCode(id)
  return await resolveCode(code)===id ? code : reserveCode(id)
}

const file = (id:string) => id.slice(0,64)+'/'+id.slice(64)+'.png'
export const photo = (id:string) => object('GET',file(id))
export async function removePhoto(id:string) {
  for (const code of [shareCode(id),previousCode(id)]) {
    if (await resolveCode(code)===id) await object('DELETE',linkKey(code))
  }
  await object('DELETE',file(id))
}
export const removeIndex = (user:string) => object('DELETE',user+'/index.json')

export async function saveShot(uid:string,image:Buffer,shared:boolean) {
  const user = owner(uid)
  const id = user+randomBytes(16).toString('hex')
  const created = Date.now()
  const shot: Shot = {id,created,name:'Screenshot '+new Date(created).toISOString().slice(0,19).replace('T',' '),
    bytes:image.length,shared,favorite:false,folder:'',expires:0,trashed:false}
  await object('PUT',file(id),image)
  try {
    shot.code=await reserveCode(id)
    await modify(user,current=>current.shots.unshift(shot))
  } catch (error) {
    await removePhoto(id)
    throw error
  }
  return id
}
