import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

const source=file=>readFileSync(new URL('../public/snapshare-extension/'+file,import.meta.url),'utf8')
const manifest=JSON.parse(source('manifest.json'))
const site='https://snapshare-rouge.vercel.app'

test('the unpacked dialog uses the same ID as the hosted account client',()=>{
  const id=createHash('sha256').update(Buffer.from(manifest.key,'base64')).digest('hex').slice(0,32)
    .replace(/./g,c=>String.fromCharCode(97+parseInt(c,16)))
  assert.ok(readFileSync(new URL('../lib/panel-client.ts',import.meta.url),'utf8').includes(id))
  assert.deepEqual(manifest.externally_connectable.matches,[site+'/*'])
})

test('panel requests require the registered tab, frame, site and allowed API',async()=>{
  const session={}
  const calls=[]
  const listeners={}
  const chrome={
    storage:{session:{set:async v=>Object.assign(session,v),get:async()=>session}},
    runtime:{onMessage:{addListener:fn=>listeners.open=fn},onMessageExternal:{addListener:fn=>listeners.request=fn}},
    tabs:{onRemoved:{addListener(){}}}
  }
  vm.runInNewContext(source('panel.js'),{chrome,URL,UPLOAD_ENDPOINT:site+'/api/upload',
    fetch:async(url,options)=>{calls.push([url,options.credentials]);return Response.json({signedIn:true})}})
  const sender={tab:{id:5},frameId:2,url:site+'/dashboard'}
  const request={method:'GET',path:'/api/session',nonce:'sample'}
  const get=(params={},from={})=>new Promise(resolve=>listeners.request({...request,...params},{...sender,...from},resolve))
  await new Promise(resolve=>listeners.open({type:'SNAPSHARE_PANEL',nonce:'sample'},sender,resolve))
  for (const from of [{frameId:0},{tab:{id:7}},{url:'https://example.org/login'},{url:site+'/other'}]) {
    assert.equal(await get({},from),undefined)
  }
  for(const params of [{nonce:'stale'},{path:'/admin-dashboard'},{method:'DELETE',path:'/api/account'}]){
    assert.equal(await get(params),undefined)
  }
  assert.equal((await get()).status,200)
  assert.deepEqual(calls,[[site+'/api/session','include']])
})
