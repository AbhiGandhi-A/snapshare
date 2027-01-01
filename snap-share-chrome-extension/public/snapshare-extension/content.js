(() => {
  if (window.__snapshareLoaded) return;
  window.__snapshareLoaded = true;
  const standalone = location.protocol === 'chrome-extension:';
  let host, root, image, imageEl, selection, shade, canvas, ctx, toolbar, crop = { x: innerWidth * .15, y: innerHeight * .15, w: innerWidth * .62, h: innerHeight * .62 }, tool = 'select', color = '#638bff', stroke = 3, marks = [], active = null, drag = null, toastTimer;
  const colors = ['#ff5d5d','#f5c84c','#57d69b','#638bff','#f5f7fa','#111318'];
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  const point = (e) => ({ x:e.clientX, y:e.clientY });
  const captureScale = () => Math.max(devicePixelRatio || 1, (imageEl?.naturalWidth || 0) / innerWidth, 3840 / Math.max(innerWidth, innerHeight));
  const updateCrop = () => {
    selection.style.left = crop.x+'px'; selection.style.top = crop.y+'px'; selection.style.width = crop.w+'px'; selection.style.height = crop.h+'px';
    selection.querySelector('.ss-size').textContent = `${Math.round(crop.w * captureScale())} × ${Math.round(crop.h * captureScale())} px`;
    if (shade) {
      const parts = shade.children, right = innerWidth - crop.x - crop.w, bottom = innerHeight - crop.y - crop.h;
      Object.assign(parts[0].style, { left:'0', top:'0', width:innerWidth+'px', height:Math.max(0,crop.y)+'px' });
      Object.assign(parts[1].style, { left:'0', top:(crop.y+crop.h)+'px', width:innerWidth+'px', height:Math.max(0,bottom)+'px' });
      Object.assign(parts[2].style, { left:'0', top:crop.y+'px', width:Math.max(0,crop.x)+'px', height:crop.h+'px' });
      Object.assign(parts[3].style, { left:(crop.x+crop.w)+'px', top:crop.y+'px', width:Math.max(0,right)+'px', height:crop.h+'px' });
    }
    const h = toolbar.offsetHeight, w = toolbar.offsetWidth;
    const below = crop.y + crop.h + 12;
    const top = below+h+8<=innerHeight ? below : crop.y>=h+20 ? crop.y-h-12 : innerHeight-h-16;
    toolbar.style.top = clamp(pinned?.y ?? top,8,innerHeight-h-8)+'px';
    toolbar.style.left = clamp(pinned?.x ?? (crop.x+(crop.w-w)/2),8,innerWidth-w-8)+'px';
  };
  const resizeCanvas = () => { const dpr=captureScale(); canvas.width=Math.round(innerWidth*dpr); canvas.height=Math.round(innerHeight*dpr); canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px';ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0); render(); };
  function render(){ if(!ctx)return; ctx.clearRect(0,0,innerWidth,innerHeight); [...marks,...(active?[active]:[])].forEach(m=>{if(!m.points.length)return;const p=m.points, a=p[0],b=p[p.length-1];ctx.lineWidth=m.size;ctx.strokeStyle=m.color;ctx.fillStyle=m.color;ctx.lineCap='round';ctx.lineJoin='round';if(m.tool==='rect'||m.tool==='highlight'||m.tool==='blur'){const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),w=Math.abs(b.x-a.x),h=Math.abs(b.y-a.y);if(m.tool==='rect')ctx.strokeRect(x,y,w,h);if(m.tool==='highlight'){ctx.globalAlpha=.28;ctx.fillRect(x,y,w,h);ctx.globalAlpha=1}if(m.tool==='blur'){const ratioX=imageEl.naturalWidth/innerWidth,ratioY=imageEl.naturalHeight/innerHeight,scale=12,temp=document.createElement('canvas');temp.width=Math.max(1,Math.ceil(w/scale));temp.height=Math.max(1,Math.ceil(h/scale));const pixel=temp.getContext('2d');pixel.imageSmoothingEnabled=true;pixel.drawImage(imageEl,Math.round(x*ratioX),Math.round(y*ratioY),Math.max(1,Math.round(w*ratioX)),Math.max(1,Math.round(h*ratioY)),0,0,temp.width,temp.height);ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(temp,0,0,temp.width,temp.height,x,y,w,h);ctx.restore();ctx.strokeStyle='#ffffff55';ctx.strokeRect(x,y,w,h)}}else if(m.tool==='arrow'&&p.length>1){const angle=Math.atan2(b.y-a.y,b.x-a.x),head=12;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x-head*Math.cos(angle-.5),b.y-head*Math.sin(angle-.5));ctx.lineTo(b.x-head*Math.cos(angle+.5),b.y-head*Math.sin(angle+.5));ctx.closePath();ctx.fill()}else if(m.tool==='pen'){ctx.beginPath();ctx.moveTo(a.x,a.y);p.slice(1).forEach(q=>ctx.lineTo(q.x,q.y));ctx.stroke()}else if(m.tool==='text'){ctx.font=`600 ${Math.max(16,m.size*5)}px system-ui`;ctx.shadowColor='#000';ctx.shadowBlur=4;ctx.fillText(m.text,a.x,a.y);ctx.shadowBlur=0}}); }
  const notify = (text) => { let el=root.querySelector('.ss-toast'); if(!el){el=document.createElement('div');el.className='ss-toast';el.setAttribute('role','status');root.append(el)}el.textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.remove(),4200); };
  let priorFocus;
  function escapeCrop(e) {
    if (e.key !== 'Escape' || !host?.isConnected || e.target?.hasAttribute?.('data-snapshare-account')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    close();
  }
  const close = () => {
    window.removeEventListener('keydown',escapeCrop,true);
    const restoreFocus = document.activeElement === host;
    host?.remove();
    if (restoreFocus && priorFocus?.isConnected) priorFocus.focus({preventScroll:true});
    window.__snapshareLoaded=false;
    chrome.runtime.onMessage.removeListener(onMessage);
    window.removeEventListener('keydown',keys);
    window.removeEventListener('resize',resizeViewport);
    window.removeEventListener('pointerup',up);
    root?.removeEventListener('pointerdown',down);
    root?.removeEventListener('pointermove',move);
    root?.removeEventListener('pointerup',up);
    if (standalone) window.close();
  };
  const output = () => {
    const dpr=captureScale(),w=Math.round(crop.w*dpr),h=Math.round(crop.h*dpr),out=document.createElement('canvas');
    out.width=w;out.height=h;
    const c=out.getContext('2d');
    const sx=imageEl.naturalWidth/innerWidth, sy=imageEl.naturalHeight/innerHeight;
    c.drawImage(imageEl,crop.x*sx,crop.y*sy,crop.w*sx,crop.h*sy,0,0,w,h);
    c.drawImage(canvas,Math.round(crop.x*dpr),Math.round(crop.y*dpr),w,h,0,0,w,h);
    const dataUrl=out.toDataURL('image/png');
    const bytes=atob(dataUrl.split(',')[1]);
    const buffer=new Uint8Array(bytes.length);
    for(let i=0;i<bytes.length;i++) buffer[i]=bytes.charCodeAt(i);
    return new Blob([buffer],{type:'image/png'});
  };
  const trackAction = event => {
    try { chrome.runtime.sendMessage({type:'SNAPSHARE_METRIC', event}).catch(() => {}); } catch {}
  };
  const copyImage = async () => { try {const blob=output();await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);trackAction('copy');notify('Copied to clipboard!')}catch(e){notify('Clipboard unavailable — use Download')} };
  const download = () => {const blob=output(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`snapshare-${new Date().toISOString().slice(0,10)}.png`;a.click();trackAction('download');setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Screenshot downloaded')};
  const share = async (protect=false) => {
    const blob=output();
    if (blob.size > 4*1024*1024) throw new Error('Select a smaller area to share a PNG under 4 MB.');
    const dataUrl = await new Promise((resolve,reject)=>{
      const reader = new FileReader();
      reader.onload = ()=>resolve(reader.result);
      reader.onerror = ()=>reject(reader.error);
      reader.readAsDataURL(blob);
    });
    const result = await new Promise((resolve,reject)=>{
      chrome.runtime.sendMessage({type:'SNAPSHARE_UPLOAD',dataUrl,protect,inPanel:!!window.__snapshareOpenAccount},response=>{
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve(response);
      });
    });
    if (!result?.url) throw new Error(result?.error || 'No share link returned');
    if (protect && window.__snapshareOpenAccount) {
      await window.__snapshareOpenAccount('/dashboard?protect='+new URL(result.url).pathname.slice(1));
      return;
    }
    if (host.isConnected) close();
  };
  const past = [], future = [];
  let pinned, previousCrop;
  function commit(mark) {
    future.length = 0;
    past.push(mark);
    marks.push(mark);
  }
  function historyStep(redo = false) {
    const from = redo ? future : past;
    if (!from.length) return;
    const action = from.pop();
    (redo ? past : future).push(action);
    if (Array.isArray(action)) marks = redo ? [] : action;
    else if (redo) marks.push(action);
    else marks.pop();
    render();
  }

  const makeToolbar = () => {
    past.length = future.length = 0;
    pinned = previousCrop = null;
    const wrap = document.createElement('div');
    wrap.className = 'ss-toolbar';
    wrap.setAttribute('role','group');
    wrap.setAttribute('aria-label','Screenshot editor');
    const icons = {
      move:'M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1',
      select:'M4 3l6 18 3-8 8-3z M13 13l7 7',
      rect:'M3 5h18v14H3z',
      arrow:'M4 20L20 4M7 4h13v13',
      pen:'M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4',
      highlight:'M5 13L16 2l6 6L11 19z M6 14l-4 5h6l2-2 M13 22h8',
      text:'M4 7V4h16v3 M12 4v16 M8 20h8',
      blur:'M3 3h18v18H3z M9 3v18 M15 3v18 M3 9h18 M3 15h18',
      full:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
      fullpage:'M5 3h14v18H5z M8 7h8 M8 11h8 M8 15h5',
      undo:'M9 4L3 10l6 6 M3 10h11a7 7 0 0 1 7 7v2',
      redo:'M15 4l6 6-6 6 M21 10H10a7 7 0 0 0-7 7v2',
      clear:'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
      copy:'M9 9h12v12H9z M15 6V3H3v12h3',
      save:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',
      share:'M12 16V3 M6 9l6-6 6 6 M4 14v7h16v-7',
      lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
      close:'M5 5l14 14 M19 5L5 19'
    };
    function button(id, title, click, label='') {
      const b = document.createElement('button');
      b.className = 'ss-btn';
      b.title = title;
      b.setAttribute('aria-label', title);
      if (icons[id]) b.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[id]+'"/></svg>';
      if (label) b.append(label);
      b.onclick = click;
      wrap.append(b);
      return b;
    }
    function divider() {
      const line = document.createElement('i');
      line.className = 'ss-sep';
      wrap.append(line);
    }
    const grip = button('move','Drag toolbar or double-click to reset',null);
    grip.classList.add('ss-grip');
    grip.onpointerdown = e => {
      const x = e.clientX - wrap.offsetLeft, y = e.clientY - wrap.offsetTop;
      grip.setPointerCapture(e.pointerId);
      grip.onpointermove = event => {
        pinned = {x:event.clientX-x, y:event.clientY-y};
        updateCrop();
      };
    };
    grip.onlostpointercapture = () => { grip.onpointermove = null; };
    grip.ondblclick = () => { pinned = null; updateCrop(); };
    const tools = [];
    for (const [id,title] of Object.entries({select:'Select or move',rect:'Rectangle',arrow:'Arrow',pen:'Pen',highlight:'Highlight',text:'Text',blur:'Pixelate'})) {
      const b = button(id,title,()=>{
        tool = id;
        for (const item of tools) item.setAttribute('aria-pressed',String(item===b));
        selection.style.cursor = id==='select'?'move':id==='text'?'text':'crosshair';
      });
      tools.push(b);
      b.setAttribute('aria-pressed',String(tool===id));
    }
    const full = button('full','Select entire viewport or restore crop',()=>{
      if (previousCrop) { crop = previousCrop; previousCrop = null; }
      else { previousCrop = crop; crop = {x:0,y:0,w:innerWidth,h:innerHeight}; }
      full.setAttribute('aria-pressed',String(!!previousCrop));
      resizeViewport();
    });
    button('fullpage','Capture full page',()=>{
      close();
      chrome.runtime.sendMessage({type:'SNAPSHARE_FULL_CAPTURE'}).catch(()=>{});
    });
    divider();
    const palette = document.createElement('div');
    palette.className = 'ss-colors';
    colors.forEach((c,i)=>{
      const b = button('', ['Red','Yellow','Green','Blue','White','Black'][i],()=>{
        color = c;
        for (const item of palette.children) item.classList.toggle('active',item===b);
      });
      b.className = 'ss-color'+(color===c?' active':'');
      b.style.background = c;
      palette.append(b);
    });
    wrap.append(palette);
    const size = button('','Change line thickness',()=>{
      stroke = stroke===3?5:stroke===5?8:stroke===8?2:3;
      size.textContent = stroke+' px';
    },stroke+' px');
    divider();
    button('undo','Undo (Ctrl+Z)',()=>historyStep());
    button('redo','Redo (Ctrl+Shift+Z)',()=>historyStep(true));
    button('clear','Clear annotations',()=>{
      if (!marks.length) return;
      future.length = 0;
      past.push(marks);
      marks = [];
      render();
    });
    divider();
    button('copy','Copy image',copyImage,'Copy');
    button('save','Download PNG',download,'Save');
    const send = button('share','Upload and create public link',async()=>{
      send.disabled = true;
      send.lastChild.textContent = 'Sending…';
      try { await share(); }
      catch (error) { notify(error.message || 'Unable to share screenshot'); }
      finally { send.disabled = false; send.lastChild.textContent = 'Share'; }
    },'Share');
    send.className = 'ss-primary';
    const lock = button('lock','Save privately and set a link password (sign in first)',async()=>{
      lock.disabled=true;
      try { await share(true); }
      catch(error) { notify(error.message || 'Could not save private screenshot'); }
      finally { lock.disabled=false; }
    });
    button('close','Close (Esc)',close);
    return wrap;
  };
  const resizeViewport = () => {
    crop.w=Math.min(crop.w,innerWidth);
    crop.h=Math.min(crop.h,innerHeight);
    crop.x=clamp(crop.x,0,Math.max(0,innerWidth-crop.w));
    crop.y=clamp(crop.y,0,Math.max(0,innerHeight-crop.h));
    resizeCanvas();
    updateCrop();
  };
  function start(data){if(host){close();chrome.runtime.onMessage.addListener(onMessage);window.addEventListener('keydown',keys);crop={x:innerWidth*.15,y:innerHeight*.15,w:innerWidth*.62,h:innerHeight*.62};tool='select';marks=[];active=null;drag=null}host=document.createElement('div');host.id='snapshare-host';const shadow=host.attachShadow({mode:'open'});const css=document.createElement('link');css.onload=updateCrop;css.rel='stylesheet';css.href=chrome.runtime.getURL('content.css');shadow.append(css);root=document.createElement('div');root.className='ss-root';shadow.append(root);image=data;imageEl=document.createElement('img');imageEl.className='ss-image';imageEl.src=data;root.append(imageEl);shade=document.createElement('div');shade.className='ss-cut';for(let i=0;i<4;i++){const part=document.createElement('div');part.className='ss-shade-part';shade.append(part)}root.append(shade);selection=document.createElement('div');selection.className='ss-selection';selection.innerHTML='<span class="ss-size"></span><div class="ss-grid"><i></i><i></i><i></i><i></i></div>'+['nw','n','ne','e','se','s','sw','w'].map(x=>`<i class="ss-handle ss-${x}" data-handle="${x}"></i>`).join('');root.append(selection);canvas=document.createElement('canvas');canvas.className='ss-canvas';root.append(canvas);toolbar=makeToolbar();root.append(toolbar);document.documentElement.append(host);
    priorFocus=document.activeElement;
    host.tabIndex=-1;
    host.style.outline='none';
    host.focus({preventScroll:true});
    window.addEventListener('keydown',escapeCrop,true);
    imageEl.onload=()=>{resizeCanvas();updateCrop();};root.addEventListener('pointerdown',down);root.addEventListener('pointermove',move);root.addEventListener('pointerup',up);window.addEventListener('resize',resizeViewport);updateCrop();}
  function down(e){if(e.target.closest('button,input')||e.target.closest('.ss-toolbar,.ss-modal-bg'))return;const p=point(e),handle=e.target.dataset.handle,inside=p.x>=crop.x&&p.x<=crop.x+crop.w&&p.y>=crop.y&&p.y<=crop.y+crop.h;if(handle)drag={mode:'resize',p,base:{...crop},handle};else if(tool==='select'&&inside)drag={mode:'move',p,base:{...crop}};else if(tool==='select')drag={mode:'select',p,base:{...crop}};else if(tool==='text'){const input=document.createElement('input');input.className='ss-text-input';input.style.left=p.x+'px';input.style.top=p.y+'px';input.placeholder='Type a label…';root.append(input);input.focus();input.onkeydown=ev=>{if(ev.key==='Enter'&&input.value.trim()){commit({tool:'text',text:input.value.trim(),points:[p],color,size:stroke});render();input.remove()}if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();input.remove()}};return}else{drag={mode:'draw',p};active={tool,points:[p],color,size:stroke}}if(drag?.mode==='select')selection.classList.add('ss-selecting');e.preventDefault();}
  function move(e){
    if(!drag)return;
    const p=point(e),dx=p.x-drag.p.x,dy=p.y-drag.p.y;
    if(drag.mode==='draw'){
      active.points.push(p);
      render();
    }else if(drag.mode==='select'){
      const left=clamp(Math.min(p.x,drag.p.x),0,innerWidth);
      const top=clamp(Math.min(p.y,drag.p.y),0,innerHeight);
      const right=clamp(Math.max(p.x,drag.p.x),0,innerWidth);
      const bottom=clamp(Math.max(p.y,drag.p.y),0,innerHeight);
      crop={x:left,y:top,w:right-left,h:bottom-top};
    }else if(drag.mode==='move'){
      crop.x=clamp(drag.base.x+dx,0,Math.max(0,innerWidth-crop.w));
      crop.y=clamp(drag.base.y+dy,0,Math.max(0,innerHeight-crop.h));
    }else{
      const h=drag.handle,c={...drag.base};
      let left=c.x,top=c.y,right=c.x+c.w,bottom=c.y+c.h;
      if(h.includes('e'))right=clamp(right+dx,left+40,innerWidth);
      if(h.includes('s'))bottom=clamp(bottom+dy,top+40,innerHeight);
      if(h.includes('w'))left=clamp(left+dx,0,right-40);
      if(h.includes('n'))top=clamp(top+dy,0,bottom-40);
      crop={x:left,y:top,w:right-left,h:bottom-top};
    }
    updateCrop();
  }
  function up(){if(drag?.mode==='draw'&&active){commit(active)}
    if(drag?.mode==='select'&&(crop.w<4||crop.h<4)){crop=drag.base;updateCrop()}selection.classList.remove('ss-selecting');active=null;drag=null;render()}
  function keys(e){
    if (!host?.isConnected || e.defaultPrevented || e.composedPath()[0]?.tagName==='INPUT') return;
    const modal = root.querySelector('.ss-modal-bg');
    if (e.key==='Escape') { e.preventDefault(); if(modal) modal.remove(); else close(); }
    if (modal || drag || !(e.ctrlKey||e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key==='z'||key==='y') {
      e.preventDefault();
      e.stopPropagation();
      historyStep(key==='y'||e.shiftKey);
    }
  }
  function showError(message){document.getElementById('snapshare-error-host')?.remove();const errorHost=document.createElement('div');errorHost.id='snapshare-error-host';errorHost.style.cssText='all:initial;position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647';const shadow=errorHost.attachShadow({mode:'closed'});const style=document.createElement('style');style.textContent=':host{all:initial}.toast{max-width:min(620px,calc(100vw - 24px));border:1px solid #8a3939;border-radius:7px;background:#241515;padding:9px 13px;color:#ffe3e3;font:13px/1.45 system-ui,sans-serif;box-shadow:0 8px 28px #0008}';const toast=document.createElement('div');toast.className='toast';toast.setAttribute('role','alert');toast.textContent=message;shadow.append(style,toast);document.documentElement.append(errorHost);window.setTimeout(()=>errorHost.remove(),7000)}
  function onMessage(message){if(message?.type==='SNAPSHARE_CAPTURE')start(message.image);if(message?.type==='SNAPSHARE_ERROR')showError(message.message||'SnapShare could not capture this page.');if(message?.type==='SNAPSHARE_CLOSE')close()}
  chrome.runtime.onMessage.addListener(onMessage);window.addEventListener('keydown',keys);
  if (standalone) {
    chrome.runtime.sendMessage({ type: 'SNAPSHARE_EDITOR_READY' }, response => {
      const status = document.querySelector('[role="status"]');
      if (chrome.runtime.lastError || !response?.image) {
        status.textContent = 'Screenshot expired. Return to the original tab and click SnapShare again.';
        return;
      }
      status.remove();
      start(response.image);
      // The editor and account tab share a stacking level. Mount the tab last.
      const script = document.createElement('script');
      script.src = chrome.runtime.getURL('account-tab.js');
      document.head.append(script);
    });
  }
})();
