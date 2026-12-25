(() => {
  if (window.__snapshareLoaded) return;
  window.__snapshareLoaded = true;
  let host, root, image, imageEl, selection, shade, canvas, ctx, toolbar, crop = { x: innerWidth * .15, y: innerHeight * .15, w: innerWidth * .62, h: innerHeight * .62 }, tool = 'select', color = '#638bff', stroke = 3, marks = [], active = null, drag = null, toastTimer;
  const colors = ['#ff5d5d','#f5c84c','#57d69b','#638bff','#f5f7fa','#111318'];
  const escape = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  const point = (e) => ({ x:e.clientX, y:e.clientY });
  const updateCrop = () => {
    selection.style.left = crop.x+'px'; selection.style.top = crop.y+'px'; selection.style.width = crop.w+'px'; selection.style.height = crop.h+'px';
    selection.querySelector('.ss-size').textContent = `${Math.round(crop.w * devicePixelRatio)} × ${Math.round(crop.h * devicePixelRatio)} px`;
    if (shade) {
      const parts = shade.children, right = innerWidth - crop.x - crop.w, bottom = innerHeight - crop.y - crop.h;
      Object.assign(parts[0].style, { left:'0', top:'0', width:innerWidth+'px', height:Math.max(0,crop.y)+'px' });
      Object.assign(parts[1].style, { left:'0', top:(crop.y+crop.h)+'px', width:innerWidth+'px', height:Math.max(0,bottom)+'px' });
      Object.assign(parts[2].style, { left:'0', top:crop.y+'px', width:Math.max(0,crop.x)+'px', height:crop.h+'px' });
      Object.assign(parts[3].style, { left:(crop.x+crop.w)+'px', top:crop.y+'px', width:Math.max(0,right)+'px', height:crop.h+'px' });
    }
    const top = crop.y + crop.h + 13 + 66 < innerHeight ? crop.y + crop.h + 12 : Math.max(8,crop.y - 76);
    toolbar.style.top = top+'px'; toolbar.style.left = clamp(crop.x,8,innerWidth - toolbar.offsetWidth - 8)+'px';
  };
  const resizeCanvas = () => { const dpr=devicePixelRatio||1; canvas.width=Math.round(innerWidth*dpr); canvas.height=Math.round(innerHeight*dpr); canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px';ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0); render(); };
  function render(){ if(!ctx)return; ctx.clearRect(0,0,innerWidth,innerHeight); [...marks,...(active?[active]:[])].forEach(m=>{if(!m.points.length)return;const p=m.points, a=p[0],b=p[p.length-1];ctx.lineWidth=m.size;ctx.strokeStyle=m.color;ctx.fillStyle=m.color;ctx.lineCap='round';ctx.lineJoin='round';if(m.tool==='rect'||m.tool==='highlight'||m.tool==='blur'){const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),w=Math.abs(b.x-a.x),h=Math.abs(b.y-a.y);if(m.tool==='rect')ctx.strokeRect(x,y,w,h);if(m.tool==='highlight'){ctx.globalAlpha=.28;ctx.fillRect(x,y,w,h);ctx.globalAlpha=1}if(m.tool==='blur'){const ratioX=imageEl.naturalWidth/innerWidth,ratioY=imageEl.naturalHeight/innerHeight,scale=12,temp=document.createElement('canvas');temp.width=Math.max(1,Math.ceil(w/scale));temp.height=Math.max(1,Math.ceil(h/scale));const pixel=temp.getContext('2d');pixel.imageSmoothingEnabled=true;pixel.drawImage(imageEl,Math.round(x*ratioX),Math.round(y*ratioY),Math.max(1,Math.round(w*ratioX)),Math.max(1,Math.round(h*ratioY)),0,0,temp.width,temp.height);ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(temp,0,0,temp.width,temp.height,x,y,w,h);ctx.restore();ctx.strokeStyle='#ffffff55';ctx.strokeRect(x,y,w,h)}}else if(m.tool==='arrow'&&p.length>1){const angle=Math.atan2(b.y-a.y,b.x-a.x),head=12;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x-head*Math.cos(angle-.5),b.y-head*Math.sin(angle-.5));ctx.lineTo(b.x-head*Math.cos(angle+.5),b.y-head*Math.sin(angle+.5));ctx.closePath();ctx.fill()}else if(m.tool==='pen'){ctx.beginPath();ctx.moveTo(a.x,a.y);p.slice(1).forEach(q=>ctx.lineTo(q.x,q.y));ctx.stroke()}else if(m.tool==='text'){ctx.font=`600 ${Math.max(16,m.size*5)}px system-ui`;ctx.shadowColor='#000';ctx.shadowBlur=4;ctx.fillText(m.text,a.x,a.y);ctx.shadowBlur=0}}); }
  const notify = (text) => { let el=root.querySelector('.ss-toast'); if(!el){el=document.createElement('div');el.className='ss-toast';root.append(el)}el.textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.remove(),2200); };
  const close = () => {
    host?.remove();
    window.__snapshareLoaded=false;
    chrome.runtime.onMessage.removeListener(onMessage);
    window.removeEventListener('keydown',keys);
    window.removeEventListener('resize',resizeViewport);
    window.removeEventListener('pointerup',up);
    root?.removeEventListener('pointerdown',down);
    root?.removeEventListener('pointermove',move);
    root?.removeEventListener('pointerup',up);
  };
  const output = () => {
    const dpr=devicePixelRatio||1,w=Math.round(crop.w*dpr),h=Math.round(crop.h*dpr),out=document.createElement('canvas');
    out.width=w;out.height=h;
    const c=out.getContext('2d');
    c.drawImage(imageEl,Math.round(crop.x*dpr),Math.round(crop.y*dpr),w,h,0,0,w,h);
    c.drawImage(canvas,Math.round(crop.x*dpr),Math.round(crop.y*dpr),w,h,0,0,w,h);
    const dataUrl=out.toDataURL('image/png');
    const bytes=atob(dataUrl.split(',')[1]);
    const buffer=new Uint8Array(bytes.length);
    for(let i=0;i<bytes.length;i++) buffer[i]=bytes.charCodeAt(i);
    return new Blob([buffer],{type:'image/png'});
  };
  const copyImage = async () => { try {const blob=output();await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);notify('Copied to clipboard!')}catch(e){notify('Clipboard unavailable — use Download')} };
  const download = () => {const blob=output(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`snapshare-${new Date().toISOString().slice(0,10)}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Screenshot downloaded')};
  const share = async () => {
    const blob=output();
    try {
      const file=new File([blob],'snapshare.png',{type:'image/png'});
      if (navigator.share && (!navigator.canShare || navigator.canShare({files:[file]}))) {
        await navigator.share({files:[file],title:'SnapShare capture'});
        notify('Capture shared');
        return;
      }
    } catch(error) {
      if (error?.name==='AbortError') return;
    }
    const dataUrl=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(blob)});
    chrome.runtime.sendMessage({type:'SNAPSHARE_UPLOAD',dataUrl},result=>{
      if(chrome.runtime.lastError){notify('Could not share capture');return}
      if(result?.error){notify(result.error);return}
      showShare(result.url)
    });
  };
  const showShare = (url) => {const modal=document.createElement('div');modal.className='ss-modal-bg';modal.innerHTML=`<section class="ss-modal" role="dialog" aria-modal="true" aria-labelledby="ss-share-title"><h2 id="ss-share-title">Your capture is ready</h2><p>Your image has been uploaded.</p><input class="ss-link" aria-label="Share link" readonly value="${escape(url)}"><div class="ss-modal-actions"><button class="ss-btn ss-close">Done</button><button class="ss-primary ss-copy-link">Copy link</button><button class="ss-btn ss-open-link">Open link ↗</button></div></section>`;root.append(modal);modal.querySelector('.ss-close').onclick=()=>modal.remove();modal.querySelector('.ss-copy-link').onclick=async()=>{try{await navigator.clipboard.writeText(url);notify('Link copied!')}catch{notify('Clipboard unavailable')}};modal.querySelector('.ss-open-link')?.addEventListener('click',()=>window.open(url,'_blank','noopener,noreferrer'));};
  const makeToolbar=()=>{
    const wrap=document.createElement('div');wrap.className='ss-toolbar';
    const defs=[['select','↖','Select'],['rect','□','Rectangle'],['arrow','↗','Arrow'],['pen','✎','Pen'],['highlight','▰','Highlight'],['text','T','Text'],['blur','▧','Blur']];
    defs.forEach(([id,glyph,label])=>{const b=document.createElement('button');b.className='ss-btn'+(tool===id?' active':'');b.textContent=glyph;b.title=label;b.setAttribute('aria-label',label);b.onclick=()=>{tool=id;wrap.querySelectorAll('.ss-btn').forEach(x=>x.classList.remove('active'));b.classList.add('active')};wrap.append(b)});
    const sep=()=>{const s=document.createElement('i');s.className='ss-sep';wrap.append(s)};sep();const palette=document.createElement('div');palette.className='ss-colors';colors.forEach(c=>{const b=document.createElement('button');b.className='ss-color'+(c===color?' active':'');b.style.background=c;b.title='Color';b.onclick=()=>{color=c;palette.querySelectorAll('.ss-color').forEach(x=>x.classList.remove('active'));b.classList.add('active')};palette.append(b)});wrap.append(palette);
    const size=document.createElement('button');size.className='ss-btn';size.textContent='●';size.title='Change stroke size';size.onclick=()=>{stroke=stroke===2?4:stroke===4?7:2;size.style.fontSize=(8+stroke)+'px'};wrap.append(size);sep();
    const action=(text,fn,title)=>{const b=document.createElement('button');b.className='ss-btn';b.textContent=text;b.title=title||text;b.onclick=fn;wrap.append(b)};
    action('↶',()=>{marks.pop();render()},'Undo');action('Clear',()=>{marks=[];render();notify('Annotations cleared')});sep();action('Copy',copyImage);action('↓',download,'Download PNG');const shareBtn=document.createElement('button');shareBtn.className='ss-primary';shareBtn.textContent='Share';shareBtn.onclick=share;wrap.append(shareBtn);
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
  function start(data){if(host){close();chrome.runtime.onMessage.addListener(onMessage);window.addEventListener('keydown',keys);crop={x:innerWidth*.15,y:innerHeight*.15,w:innerWidth*.62,h:innerHeight*.62};tool='select';marks=[];active=null;drag=null}host=document.createElement('div');host.id='snapshare-host';const shadow=host.attachShadow({mode:'open'});const css=document.createElement('link');css.rel='stylesheet';css.href=chrome.runtime.getURL('content.css');shadow.append(css);root=document.createElement('div');root.className='ss-root';shadow.append(root);image=data;imageEl=document.createElement('img');imageEl.className='ss-image';imageEl.src=data;root.append(imageEl);shade=document.createElement('div');shade.className='ss-cut';for(let i=0;i<4;i++){const part=document.createElement('div');part.className='ss-shade-part';shade.append(part)}root.append(shade);selection=document.createElement('div');selection.className='ss-selection';selection.innerHTML='<span class="ss-size"></span><div class="ss-grid"><i></i><i></i><i></i><i></i></div>'+['nw','n','ne','e','se','s','sw','w'].map(x=>`<i class="ss-handle ss-${x}" data-handle="${x}"></i>`).join('');root.append(selection);canvas=document.createElement('canvas');canvas.className='ss-canvas';root.append(canvas);toolbar=makeToolbar();root.append(toolbar);const instructions=document.createElement('div');instructions.className='ss-instructions';instructions.textContent='Drag to select · Move or resize the frame · Esc to close';root.append(instructions);document.documentElement.append(host);imageEl.onload=()=>resizeCanvas();root.addEventListener('pointerdown',down);root.addEventListener('pointermove',move);root.addEventListener('pointerup',up);window.addEventListener('resize',resizeViewport);updateCrop();}
  function down(e){if(e.target.closest('button,input')||e.target.closest('.ss-toolbar'))return;const p=point(e),handle=e.target.dataset.handle,inside=p.x>=crop.x&&p.x<=crop.x+crop.w&&p.y>=crop.y&&p.y<=crop.y+crop.h;if(handle)drag={mode:'resize',p,base:{...crop},handle};else if(tool==='select'&&inside)drag={mode:'move',p,base:{...crop}};else if(tool==='select')drag={mode:'select',p,base:{...crop}};else if(tool==='text'){const input=document.createElement('input');input.className='ss-text-input';input.style.left=p.x+'px';input.style.top=p.y+'px';input.placeholder='Type a label…';root.append(input);input.focus();input.onkeydown=ev=>{if(ev.key==='Enter'&&input.value.trim()){marks.push({tool:'text',text:input.value.trim(),points:[p],color,size:stroke});render();input.remove()}if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();input.remove()}};return}else{drag={mode:'draw',p};active={tool,points:[p],color,size:stroke}}if(drag?.mode==='select')selection.classList.add('ss-selecting');e.preventDefault();}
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
  function up(){if(drag?.mode==='draw'&&active)marks.push(active);selection.classList.remove('ss-selecting');active=null;drag=null;render()}
  function keys(e){if(e.key==='Escape')close();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){marks.pop();render()}}
  function showError(message){document.getElementById('snapshare-error-host')?.remove();const errorHost=document.createElement('div');errorHost.id='snapshare-error-host';errorHost.style.cssText='all:initial;position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647';const shadow=errorHost.attachShadow({mode:'closed'});const style=document.createElement('style');style.textContent=':host{all:initial}.toast{max-width:min(620px,calc(100vw - 24px));border:1px solid #8a3939;border-radius:7px;background:#241515;padding:9px 13px;color:#ffe3e3;font:13px/1.45 system-ui,sans-serif;box-shadow:0 8px 28px #0008}';const toast=document.createElement('div');toast.className='toast';toast.setAttribute('role','alert');toast.textContent=message;shadow.append(style,toast);document.documentElement.append(errorHost);window.setTimeout(()=>errorHost.remove(),7000)}
  function onMessage(message){if(message?.type==='SNAPSHARE_CAPTURE')start(message.image);if(message?.type==='SNAPSHARE_ERROR')showError(message.message||'SnapShare could not capture this page.')}
  chrome.runtime.onMessage.addListener(onMessage);window.addEventListener('keydown',keys);
})();
