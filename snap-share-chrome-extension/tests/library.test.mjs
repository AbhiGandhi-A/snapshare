import {createHash} from 'node:crypto'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {edit,visible} from '../lib/library.ts'
import {saveShot,library,modify,owner,photo,removePhoto,validId,shareCode,resolveCode,shortenExisting} from '../lib/r2.ts'

test('sharing expires at the deadline and trash restores privately',()=>{
  const shot={id:'fixed',shared:true,expires:100,trashed:false}
  assert.equal(visible(shot,99),true)
  assert.equal(visible(shot,100),false)
  const trashed=edit(shot,{id:'other',trashed:true})
  assert.equal(trashed.id,shot.id)
  assert.equal(visible(trashed,1),false)
  assert.equal(visible(edit(trashed,{trashed:false}),1),false)
})

test('metadata edits preserve identity, size and timestamp',()=>{
  const shot={id:'one',bytes:10,created:1}
  assert.deepEqual(edit(shot,{id:'two',created:7,bytes:11,name:'  A  ',folder:' Work ',favorite:true}),
    {...shot,name:'A',folder:'Work',favorite:true})
})

function mockBucket(t) {
  const keys={CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_BUCKET_NAME:'test',
    CLOUDFLARE_ACCESS_KEY_ID:'fixture',CLOUDFLARE_SECRET_ACCESS_KEY:'fixture-secret'}
  const original={...process.env}
  Object.assign(process.env,keys)
  t.after(()=>{for(const key in keys) {
    if(original[key]===undefined) delete process.env[key]
    else process.env[key]=original[key]
  }})
  const state={files:new Map(),conflicts:0,fail:false}
  let version=0
  t.mock.method(globalThis,'fetch',async(url,{method,headers,body})=>{
    assert.match(url,/^https:\/\/a{32}\.r2\.cloudflarestorage\.com\/test\/snapshare\/v1\//)
    assert.match(headers.Authorization,/AWS4-HMAC-SHA256 Credential=fixture\/.+Signature=[a-f0-9]{64}$/)
    assert.ok(!headers.Authorization.includes(keys.CLOUDFLARE_SECRET_ACCESS_KEY))
    const entry=state.files.get(url)
    if(method==='GET') return entry?new Response(entry.body,{headers:{etag:entry.etag}}):new Response(null,{status:404})
    if(method==='DELETE') state.files.delete(url)
    if(method==='PUT'){
      if(entry && headers['If-None-Match']==='*') return new Response(null,{status:412})
      if(url.endsWith('index.json')){
        if(state.fail) return new Response(null,{status:503})
        if(state.conflicts>0){state.conflicts--;return new Response(null,{status:412})}
        assert.equal(entry?headers['If-Match']:headers['If-None-Match'],entry?.etag??'*')
      }
      state.files.set(url,{body,etag:'"'+(++version)+'"'})
    }
    return new Response()
  })
  return state
}

test('private files are isolated per account and share uploads are distinct',async t=>{
  mockBucket(t)
  const id=await saveShot('a',Buffer.from('image'),false)
  assert.ok(validId.test(id))
  assert.equal((await library(owner('b'))).shots.length,0)
  assert.equal(visible((await library(owner('a'))).shots[0]),false)
  assert.equal(await (await photo(id)).text(),'image')
  await saveShot('a',Buffer.from('second'),true)
  const {shots}=await library(owner('a'))
  assert.equal(shots.length,2)
  assert.ok(visible(shots[0]))
  await removePhoto(id)
  assert.equal((await photo(id)).status,404)
})

test('conditional index writes retry on conflict',async t=>{
  const state=mockBucket(t)
  await saveShot('a',Buffer.from('a'),true)
  state.conflicts=1
  await modify(owner('a'),index=>{index.shots[0].shared=false})
  assert.equal((await library(owner('a'))).shots[0].shared,false)
})

test('failed index write cleans up new file',async t=>{
  const state=mockBucket(t)
  state.fail=true
  await assert.rejects(saveShot('a',Buffer.from('a'),true))
  assert.equal(state.files.size,0)
})

test('R2 reports a safe error code without logging response details',async t=>{
  mockBucket(t)
  for(const code of ['SignatureDoesNotMatch','AccessDenied','InvalidAccessKeyId','PrivateValue']){
    globalThis.fetch.mock.mockImplementation(async()=>new Response(
      '<Error><Code>'+code+'</Code><Message>private details</Message></Error>',{status:403}))
    const expected = code==='PrivateValue'?'UnknownError':code
    await assert.rejects(library(owner('a')), {message:'R2 request failed: 403 '+expected+' (GET)'})
  }
})

test('extra whitespace on a pasted R2 key does not affect authorization',async t=>{
  mockBucket(t)
  process.env.CLOUDFLARE_ACCESS_KEY_ID=' fixture\n'
  assert.deepEqual(await library(owner('a')),{shots:[]})
})

test('short links use a stable URL-safe code and disappear on permanent deletion',async t=>{
  mockBucket(t)
  const id=await saveShot('user',Buffer.from('image'),true)
  const code=shareCode(id)
  assert.match(code,/^[a-zA-Z0-9_-]{12}$/)
  assert.equal((await library(owner('user'))).shots[0].code,code)
  assert.equal(await resolveCode(code),id)
  assert.equal(await shortenExisting(id),code)
  await removePhoto(id)
  assert.equal(await resolveCode(code),null)
})

test('old IDs get a stable alias only if the screenshot exists',async t=>{
  const state=mockBucket(t)
  const user=owner('user')
  const id=user+'b'.repeat(32)
  assert.equal(await shortenExisting(id),null)
  assert.equal(state.files.size,0)
  await modify(user,index=>index.shots.push({id,shared:true,protected:true}))
  const code=await shortenExisting(id)
  assert.equal(await shortenExisting(id),code)
  assert.equal(await resolveCode(code),id)
  assert.deepEqual((await library(user)).shots,[{id,shared:true,protected:true}])
  assert.equal(await resolveCode('../index.json'),null)
})

test('shortening refuses to overwrite a conflicting alias',async t=>{
  const state=mockBucket(t)
  const user=owner('legacy')
  const id=user+'c'.repeat(32)
  await modify(user,index=>index.shots.push({id}))
  const key=[...state.files.keys()][0].replace(user+'/index.json','links/'+shareCode(id))
  state.files.set(key,{body:'d'.repeat(96)})
  await assert.rejects(shortenExisting(id),/Share code unavailable/)
  assert.equal(state.files.get(key).body,'d'.repeat(96))
})

test('existing 16-character links resolve alongside the shorter alias until deletion',async t=>{
  const state=mockBucket(t)
  const user=owner('previous')
  const id=user+'f'.repeat(32)
  const old=createHash('sha256').update(id).digest('base64url').slice(0,16)
  await modify(user,index=>index.shots.push({id,code:old,shared:true}))
  const key=[...state.files.keys()][0].replace(user+'/index.json','links/'+old)
  state.files.set(key,{body:id})
  const code=await shortenExisting(await resolveCode(old))
  assert.equal(code.length,12)
  assert.equal(await resolveCode(code),id)
  assert.equal(await resolveCode(old),id)
  await removePhoto(id)
  assert.equal(await resolveCode(old),null)
  assert.equal(await resolveCode(code),null)
})
