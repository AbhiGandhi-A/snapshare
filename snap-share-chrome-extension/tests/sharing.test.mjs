import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {hashPassword,matchesPassword} from '../lib/share-password.ts'
import {edit} from '../lib/library.ts'

test('screenshot passwords use unique salts and reject incorrect passwords',async()=>{
  const first=await hashPassword('sample-link-password')
  assert.notEqual(first,await hashPassword('sample-link-password'))
  assert.equal(await matchesPassword('incorrect',first),false)
  assert.equal(await matchesPassword('sample-link-password',first),true)
})

test('normal metadata edits cannot add or remove password protection',()=>{
  assert.equal(edit({protected:true},{protected:false}).protected,true)
  assert.equal(edit({protected:false},{protected:true}).protected,false)
})

const extension = file=>readFileSync(new URL('../public/snapshare-extension/'+file,import.meta.url),'utf8')
test('full page offsets cover the final partial viewport',()=>{
  const context=vm.createContext({})
  vm.runInContext(extension('capture.js'),context)
  assert.deepEqual(Array.from(context.offsets(1470,600)),[0,600,870])
  assert.deepEqual(Array.from(context.offsets(600,600)),[0])
})

test('password link uploads always request private storage',async()=>{
  let headers
  const context=vm.createContext({atob,Blob,Uint8Array,fetch:async(url,options)=>{
    headers=options.headers
    return Response.json({url:'https://example.org/shot'})
  }})
  vm.runInContext(extension('upload-handler.js'),context)
  await context.uploadImage('data:image/png;base64,AAAA',true)
  assert.equal(headers['X-Snap-Private'],'1')
  await context.uploadImage('data:image/png;base64,AAAA')
  assert.equal(headers['X-Snap-Private'],undefined)
})
