import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

test('release notices skip first install and same-version reloads and appear once per stage',async()=>{
  const notices=[],state={},runtime={getManifest:()=>({version:'1.0.21'}),getURL:path=>'https://example.org/'+path}
  for(const key of ['onInstalled','onUpdateAvailable']) runtime[key]={addListener:fn=>runtime[key]=fn}
  const chrome={runtime,storage:{local:{get:async()=>state,set:async data=>Object.assign(state,data)}},
    windows:{create:async options=>notices.push(new URL(options.url).searchParams.get('kind'))}}
  vm.runInNewContext(readFileSync(new URL('../public/snapshare-extension/updates.js',import.meta.url),'utf8'),{chrome,URLSearchParams})
  runtime.onInstalled({reason:'install'})
  runtime.onInstalled({reason:'update',previousVersion:'1.0.21'})
  for(let i=0;i<2;i++){
    runtime.onUpdateAvailable({version:'1.0.21'})
    await new Promise(resolve=>setImmediate(resolve))
  }
  runtime.onInstalled({reason:'update',previousVersion:'1.0.20'})
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(notices,['available','installed'])
})
