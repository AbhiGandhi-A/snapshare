import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const ctx=vm.createContext({})
vm.runInContext(readFileSync(new URL('../public/snapshare-extension/capture.js',import.meta.url),'utf8'),ctx)
const app={origin:'https://app.example',left:200,top:60,width:1000,height:680}
const admin={frameId:0,result:{shopify:true,width:1200,height:740,frames:[app]}}
test('Shopify targets the visible app and preserves viewport coordinates',()=>{
  const pane=ctx.selectPane([admin,{frameId:2,result:{...app,direct:true,totalHeight:2020,stepY:630}}])
  assert.equal(pane.frameId,2)
  assert.equal(pane.offset.left,200)
  assert.equal(pane.viewportWidth,1200)
  assert.equal(pane.stepY,630)
})
test('inaccessible Shopify frame selects only the app origin for permission',()=>{
  assert.equal(ctx.selectPane([admin]).needsAccess,app.origin)
})
test('overlapping tiles stop at the final valid scroll position',()=>{
  assert.deepEqual([...ctx.offsets(2020,630,504)],[0,504,1008,1390])
})

test('Shopify keeps one fixed header and footer even with a 66px final scroll',()=>{
  for(const height of [971,2450]) for(const scale of [1,2]){
    const step=905
    const ys=ctx.offsets(height,step,Math.floor(step*.7))
    const rows=new Array(height*scale).fill(null)
    for(const y of ys){
      for(let i=ctx.shopifySkip(ys,y,step,scale);i<step*scale;i++){
        rows[y*scale+i]=i<80*scale?'header':i>=(step-66)*scale?'footer':y*scale+i
      }
    }
    for(let i=0;i<rows.length;i++){
      assert.equal(rows[i],i<80*scale?'header':i>=(height-66)*scale?'footer':i)
    }
  }
})
