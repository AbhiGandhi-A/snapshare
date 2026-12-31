// Runs in Chrome's isolated world. Only field geometry leaves the page.
async function pageGeometry(position) {
  const documentScroller=document.scrollingElement||document.documentElement;
  let scroller=documentScroller;
  if (location.hostname==='admin.shopify.com' || window!==top) {
    const candidates=[documentScroller,...document.querySelectorAll('*')];
    const containers=candidates.filter(el=>{
      const style=getComputedStyle(el);
      const rect=el.getBoundingClientRect();
      return rect.width>100 && rect.height>100 && el.scrollHeight>el.clientHeight+50 &&
        /(auto|scroll|hidden|clip)/.test(style.overflowY);
    });
    const internal=containers.filter(el=>{
      if (el===documentScroller) return false;
      const original=el.scrollTop;
      el.scrollTop=1;
      const movable=el.scrollTop>0;
      el.scrollTop=original;
      return movable;
    }).sort((a,b)=>b.scrollHeight-a.scrollHeight)[0];
    const docOverflow=getComputedStyle(documentScroller).overflowY;
    if (internal && (docOverflow==='hidden' || internal.scrollHeight>=documentScroller.scrollHeight)) scroller=internal;
  }
  if (position) {
    if (position.restore) {
      if (scroller===documentScroller) window.scrollTo({left:position.x,top:position.y,behavior:'instant'});
      else scroller.scrollTo({left:position.x,top:position.y,behavior:'instant'});
      return;
    }
    if (document.getElementById('snapshare-host')) throw new Error('Close the crop editor first.');
    if (scroller===documentScroller) window.scrollTo({left:position.x,top:position.y,behavior:'instant'});
    else scroller.scrollTo({left:position.x,top:position.y,behavior:'instant'});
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
  const frameRects=[...document.querySelectorAll('iframe')].map(frame=>{
    const rect=frame.getBoundingClientRect();
    return {src:frame.src,left:rect.left,top:rect.top,width:rect.width,height:rect.height};
  });
  const x=scroller===documentScroller?scrollX:scroller.scrollLeft;
  const y=scroller===documentScroller?scrollY:scroller.scrollTop;
  return {masks,frameRects,x,y,width:innerWidth,height:innerHeight,
    stepX:Math.min(scroller.clientWidth||innerWidth,innerWidth),stepY:Math.min(scroller.clientHeight||innerHeight,innerHeight),
    totalWidth:scroller.scrollWidth,totalHeight:scroller.scrollHeight,editing:!!document.getElementById('snapshare-host'),
    frameUrl:location.href,isFrame:window!==top,isShopifyAdmin:location.hostname==='admin.shopify.com'};
}

async function geometry(tab,position=null) {
  const target=position?.frameId!==undefined?{tabId:tab.id,frameIds:[position.frameId]}:{tabId:tab.id,allFrames:true};
  const frames=await chrome.scripting.executeScript({target,func:pageGeometry,args:[position]});
  if (position?.frameId!==undefined) {
    const result=frames[0]?.result;
    if (result) result.frameRect=position.frameRect;
    return result;
  }
  const main=frames.find(frame=>frame.frameId===0)?.result;
  let selected=main;
  let selectedFrameId=0;
  if (main?.isShopifyAdmin) {
    const nested=frames.filter(frame=>frame.frameId!==0 && frame.result?.isFrame && frame.result.frameUrl)
      .sort((a,b)=>b.result.totalHeight-a.result.totalHeight)[0];
    if (nested?.result.totalHeight>nested?.result.height) {
      selected=nested.result;
      selectedFrameId=nested.frameId;
    }
  }
  if (!selected) return;
  const frameUrl=selected.frameUrl;
  if (selectedFrameId && frameUrl && main?.frameRects) {
    const url=new URL(frameUrl);
    const exact=main.frameRects.find(frame=>frame.src===frameUrl);
    const same=main.frameRects.find(frame=>{
      try { const src=new URL(frame.src); return src.origin===url.origin && src.pathname===url.pathname; }
      catch { return false; }
    });
    selected.frameRect=exact||same;
  }
  selected.frameId=selectedFrameId;
  return selected;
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
    const scaleX=bitmap.width/info.width,scaleY=bitmap.height/info.height;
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

function offsets(total,step) {
  const last=Math.max(0,total-step);
  const points=[];
  for(let i=0;i<last;i+=step) points.push(i);
  points.push(last);
  return points;
}

let stitching=false;
async function fullCapture(tab) {
  if (stitching || !tab?.id) return;
  stitching=true;
  let original,hidden;
  try {
    original=await geometry(tab);
    if (!original || original.editing) throw new Error('Close the crop editor first.');
    const {totalWidth:w,totalHeight:h,stepX,stepY}=original;
    if (Math.ceil(w/stepX)*Math.ceil(h/stepY)>48) throw new Error('Page too large. Zoom out and try again.');
    const xs=offsets(w,stepX), ys=offsets(h,stepY);
    hidden=await chrome.tabs.sendMessage(tab.id,{type:'SNAPSHARE_HIDE_TAB'}).catch(()=>false);
    let canvas,scaleX,scaleY,count=0;
    for (const y of ys) for (const x of xs) {
      if (count++) await new Promise(resolve=>setTimeout(resolve,400));
      await chrome.action.setBadgeText({tabId:tab.id,text:String(count)});
      const info=await geometry(tab,{x,y,frameId:original.frameId,frameRect:original.frameRect});
      if (!info || Math.abs(info.x-x)>1 || Math.abs(info.y-y)>1 || info.width!==original.width || info.height!==original.height) {
        throw new Error('Page moved or resized during capture.');
      }
      const data=await captureFrame(tab,info);
      const bitmap=await createImageBitmap(await (await fetch(data)).blob());
      try {
        if (!canvas) {
          scaleX=bitmap.width/info.width;
          scaleY=bitmap.height/info.height;
          const width=Math.round(w*scaleX),height=Math.round(h*scaleY);
          if (width*height>48000000 || Math.max(width,height)>32000) throw new Error('Page too large. Zoom out and try again.');
          canvas=new OffscreenCanvas(width,height);
        }
        const dx=Math.round(info.x*scaleX),dy=Math.round(info.y*scaleY);
        const sw=Math.round(stepX*scaleX),sh=Math.round(stepY*scaleY);
        canvas.getContext('2d').drawImage(bitmap,0,0,sw,sh,dx,dy,sw,sh);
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
    if(original && !original.editing) await geometry(tab,{x:original.x,y:original.y,restore:true,frameId:original.frameId,frameRect:original.frameRect}).catch(()=>{});
    if(hidden) void chrome.tabs.sendMessage(tab.id,{type:'SNAPSHARE_SHOW_TAB'}).catch(()=>{});
    stitching=false;
  }
}
