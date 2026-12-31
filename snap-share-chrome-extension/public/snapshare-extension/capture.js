// Runs in the isolated world. Never inspect field values.
async function pageGeometry(position,full) {
  const doc=document.scrollingElement||document.documentElement;
  const shopify=location.hostname==='admin.shopify.com';
  const direct=window!==top && parent===top;
  let scroller=doc;
  if(full && (shopify||direct)) {
    if(position) {
      scroller=window.__snapPane;
      if(!scroller?.isConnected) throw new Error('The app changed during capture.');
    } else {
      const panes=[...document.querySelectorAll('*')].filter(el=>
        el!==doc && el.clientWidth>=innerWidth*0.45 && el.clientHeight>=innerHeight*0.35 &&
        el.scrollHeight>el.clientHeight+1 && /auto|scroll/.test(getComputedStyle(el).overflowY));
      scroller=panes.sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0]||doc;
      window.__snapPane=scroller;
    }
  }
  if(position) {
    const target=scroller===doc?window:scroller;
    target.scrollTo({left:position.x,top:position.y,behavior:'instant'});
    if(position.restore) {delete window.__snapPane;return;}
    await new Promise(resolve=>setTimeout(resolve,180));
  }
  const masks = [];
  function inspect(root,x,y) {
    for (const field of root.querySelectorAll('input')) {
      if (field.type !== 'password' && !/passw|passwd|password|passcode|pwd/i.test(
        [field.name,field.id,field.autocomplete,field.placeholder,field.getAttribute('aria-label')].join(' '))) continue;
      const rect = field.getBoundingClientRect();
      if (rect.width && rect.height) masks.push([x+rect.left,y+rect.top,rect.width,rect.height]);
    }
    for (const frame of root.querySelectorAll('iframe')) {
      const rect = frame.getBoundingClientRect();
      if (frame.contentDocument) inspect(frame.contentDocument,x+rect.left+frame.clientLeft,y+rect.top+frame.clientTop);
    }
    for (const el of root.querySelectorAll('*')) if (el.shadowRoot) inspect(el.shadowRoot,x,y);
  }
  inspect(document,0,0);
  const frames=[];
  if(full && shopify) for(const el of document.querySelectorAll('iframe')) {
    const rect=el.getBoundingClientRect();
    if(el.clientWidth<innerWidth*.45 || el.clientHeight<innerHeight*.35 || rect.right<=0 || rect.bottom<=0) continue;
    try {
      const url=new URL(el.src,location.href);
      if(url.protocol==='https:') frames.push({origin:url.origin,left:rect.left+el.clientLeft,top:rect.top+el.clientTop,width:el.clientWidth,height:el.clientHeight});
    } catch {}
  }
  const rect=scroller===doc?{left:0,top:0}:scroller.getBoundingClientRect();
  const left=rect.left+scroller.clientLeft,topEdge=rect.top+scroller.clientTop;
  const stepX=Math.min(scroller.clientWidth||innerWidth,innerWidth),stepY=Math.min(scroller.clientHeight||innerHeight,innerHeight);
  return {masks,frames,shopify,direct,origin:location.origin,width:innerWidth,height:innerHeight,
    x:scroller===doc?scrollX:scroller.scrollLeft,y:scroller===doc?scrollY:scroller.scrollTop,
    left,topEdge,stepX,stepY,totalWidth:scroller.scrollWidth,totalHeight:scroller.scrollHeight,
    editing:!!document.getElementById('snapshare-host')};
}

function selectPane(frames) {
  const main=frames.find(f=>f.frameId===0)?.result;
  if(!main)return;
  let selected={frameId:0,result:main},offset={left:0,top:0};
  const app=main.shopify && main.frames.sort((a,b)=>b.width*b.height-a.width*a.height)[0];
  if(app && !main.editing) {
    const match=frames.find(f=>f.result?.direct && f.result.origin===app.origin &&
      Math.abs(f.result.width-app.width)<3 && Math.abs(f.result.height-app.height)<3);
    if(!match)return {...main,needsAccess:app.origin};
    selected=match;
    offset=app;
  }
  return {...selected.result,frameId:selected.frameId,offset,viewportWidth:main.width,viewportHeight:main.height};
}

async function geometry(tab,position=null,full=false) {
  const target=full && !position ? {tabId:tab.id,allFrames:true}:{tabId:tab.id,frameIds:[position?.frameId||0]};
  const frames=await chrome.scripting.executeScript({target,func:pageGeometry,args:[position,full]});
  if(!full)return frames[0]?.result;
  if(!position)return selectPane(frames);
  return frames[0]?.result;
}

async function requestAppAccess(tab,origin) {
  const pattern=origin+'/*';
  if(await chrome.permissions.contains({origins:[pattern]})) throw new Error('Could not locate the Shopify app. Reload the page and retry.');
  const key='shopify:'+crypto.randomUUID();
  await chrome.storage.session.set({[key]:{pattern,tabId:tab.id,windowId:tab.windowId}});
  await chrome.tabs.create({windowId:tab.windowId,url:chrome.runtime.getURL('app-access.html')+'#'+key});
}

async function pngData(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text='';
  for(let i=0;i<bytes.length;i+=16384) text+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return 'data:'+blob.type+';base64,'+btoa(text);
}

async function captureFrame(tab,info) {
  async function assertActive() {
    const [active]=await chrome.tabs.query({active:true,windowId:tab.windowId});
    if (active?.id!==tab.id) throw new Error('Keep the captured tab active.');
  }
  await assertActive();
  const data=await chrome.tabs.captureVisibleTab(tab.windowId,{format:'png'});
  await assertActive();
  if (!info?.masks.length && !info?.frameRect) return data;
  const bitmap=await createImageBitmap(await (await fetch(data)).blob());
  const canvas=new OffscreenCanvas(bitmap.width,bitmap.height);
  const ctx=canvas.getContext('2d');
  const rect=info.frameRect;
  if (rect) {
    const scaleX=bitmap.width/info.viewportWidth,scaleY=bitmap.height/info.viewportHeight;
    canvas.width=Math.round(rect.width*scaleX);
    canvas.height=Math.round(rect.height*scaleY);
    ctx.drawImage(bitmap,rect.left*scaleX,rect.top*scaleY,canvas.width,canvas.height,0,0,canvas.width,canvas.height);
  } else ctx.drawImage(bitmap,0,0);
  bitmap.close();
  ctx.scale(canvas.width/(rect?.width||info.width),canvas.height/(rect?.height||info.height));
  // An opaque center keeps the original characters out of the exported pixels.
  ctx.fillStyle='#242938';
  ctx.shadowColor='#242938';
  ctx.shadowBlur=8;
  for(const [x,y,w,h] of info.masks) ctx.fillRect(x-2,y-2,w+4,h+4);
  return pngData(await canvas.convertToBlob());
}

function offsets(total,step,stride=step) {
  const last=Math.max(0,total-step);
  const points=[];
  for(let i=0;i<last;i+=stride) points.push(i);
  points.push(last);
  return points;
}

// Join Shopify tiles away from both the sticky header and floating footer.
function shopifySkip(ys,y,step,scale) {
  if (!y) return 0;
  const previousEnd=ys[ys.indexOf(y)-1]+step;
  return Math.max(0,Math.round((previousEnd+y)*scale/2)-Math.round(y*scale));
}

let stitching=false;
async function fullCapture(tab) {
  if (stitching || !tab?.id) return;
  stitching=true;
  let original,hidden;
  try {
    const shopify=tab.url?.startsWith('https://admin.shopify.com/') || (!tab.url && (await geometry(tab))?.shopify);
    original=await geometry(tab,null,!!shopify);
    if(original?.needsAccess) {
      await requestAppAccess(tab,original.needsAccess);
      return;
    }
    if (!original || original.editing) throw new Error('Close the crop editor first.');
    const {totalWidth:w,totalHeight:h,stepX,stepY}=original;
    if (Math.ceil(w/stepX)*Math.ceil(h/stepY)>48) throw new Error('Page too large. Zoom out and try again.');
    const xs=offsets(w,stepX), ys=offsets(h,stepY,shopify?Math.max(1,Math.floor(stepY*.7)):stepY);
    if(xs.length*ys.length>48) throw new Error('Page too large. Zoom out and try again.');
    hidden=await chrome.tabs.sendMessage(tab.id,{type:'SNAPSHARE_HIDE_TAB'}).catch(()=>false);
    let canvas,scaleX,scaleY,count=0;
    for (const y of ys) for (const x of xs) {
      if (count++) await new Promise(resolve=>setTimeout(resolve,400));
      await chrome.action.setBadgeText({tabId:tab.id,text:String(count)});
      const info=await geometry(tab,{x,y,frameId:original.frameId},!!shopify);
      if(info && shopify) {
        info.frameRect={left:original.offset.left+info.left,top:original.offset.top+info.topEdge,width:stepX,height:stepY};
        info.masks=info.masks.map(([mx,my,w,h])=>[mx-info.left,my-info.topEdge,w,h]);
        info.viewportWidth=original.viewportWidth;
        info.viewportHeight=original.viewportHeight;
      }
      if (!info || Math.abs(info.x-x)>1 || Math.abs(info.y-y)>1 || info.width!==original.width || info.height!==original.height) {
        throw new Error('Page moved or resized during capture.');
      }
      const data=await captureFrame(tab,info);
      const bitmap=await createImageBitmap(await (await fetch(data)).blob());
      try {
        if (!canvas) {
          scaleX=bitmap.width/(shopify?stepX:info.width);
          scaleY=bitmap.height/(shopify?stepY:info.height);
          const width=Math.round(w*scaleX),height=Math.round(h*scaleY);
          if (width*height>48000000 || Math.max(width,height)>32000) throw new Error('Page too large. Zoom out and try again.');
          canvas=new OffscreenCanvas(width,height);
        }
        const dx=Math.round(info.x*scaleX),dy=Math.round(info.y*scaleY);
        const sw=Math.round(stepX*scaleX),sh=Math.round(stepY*scaleY);
        const skip=shopify ? shopifySkip(ys,y,stepY,scaleY) : 0;
        canvas.getContext('2d').drawImage(bitmap,0,skip,sw,sh-skip,dx,dy+skip,sw,sh-skip);
      } finally { bitmap.close(); }
    }
    const blob=await canvas.convertToBlob();
    if(blob.size>40*1024*1024) throw new Error('PNG too large. Zoom out and try again.');
    await openEditor(tab,await pngData(blob),true);
    void track('screenshot');
    await clearActionError(tab.id);
  } catch(error) {
    void track('capture_failed');
    await reportCaptureError(tab,error.message || 'Full page capture unavailable.');
  } finally {
    if(original && !original.editing && !original.needsAccess) await geometry(tab,{x:original.x,y:original.y,restore:true,frameId:original.frameId},!!original.offset).catch(()=>{});
    if(hidden) void chrome.tabs.sendMessage(tab.id,{type:'SNAPSHARE_SHOW_TAB'}).catch(()=>{});
    stitching=false;
  }
}
