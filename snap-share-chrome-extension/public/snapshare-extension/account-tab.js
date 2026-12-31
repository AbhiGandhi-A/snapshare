(() => {
  if (window.__snapshareSideTab) {
    window.__snapshareSideTab();
    return;
  }
  const host = document.createElement('div');
  host.setAttribute('data-snapshare-account','');
  const shadow = host.attachShadow({mode:'closed'});
  shadow.innerHTML = `
    <style>
      :host { all:initial!important; position:fixed!important; right:0!important; top:38vh!important; z-index:2147483647!important; }
      button { font:inherit; display:flex; align-items:center; gap:9px; background:#171d2a; border:1px solid #ffffff26; border-radius:13px 0 0 13px; padding:8px; cursor:pointer; color:#edf2ff; box-shadow:0 4px 16px #0004 }
      button:hover,button[aria-expanded=true] { background:#263555 }
      button:focus-visible,a:focus-visible { outline:2px solid #87a9ff }
      nav { position:absolute; top:calc(100% + 6px); right:6px; width:min(250px,85vw); max-height:calc(62vh - 76px); overflow:auto; padding:6px; border:1px solid #333c50; border-radius:12px; background:#151b27; box-shadow:0 8px 26px #0005; color:#bdc9dd; font:13px/1.5 system-ui; }
      nav:not([hidden]) { animation:slide .18s ease-out }
      nav button { width:100%; text-align:left; border:0; box-shadow:none; display:flex; color:#edf2ff; text-decoration:none; padding:9px 12px; border-radius:7px; font-weight:550 }
      small { display:block; padding:10px 12px 4px; color:#a5b3cd; border-top:1px solid #343f52 }
      button.recent { display:flex; gap:10px; align-items:center; padding:7px; }
      .recent img { border-radius:5px; background:#080b11; }
      .recent span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      nav button:hover { background:#293957 }
      nav button:first-child { background:#24447d; color:white; justify-content:space-between; }
      nav button:first-child:hover { background:#31599e }
      nav button:first-child::after { content:'→'; font-size:16px }
      nav button { margin:2px 0; }
      dialog { position:fixed; inset:0 12px 0 auto; margin:auto 0; width:min(440px,calc(100vw - 24px)); height:min(780px,calc(100dvh - 24px)); max-width:none; max-height:none; box-sizing:border-box; padding:0; overflow:hidden; background:#0c1019; color:#eef3ff; font:14px system-ui; border:1px solid #39445b; border-radius:18px; box-shadow:0 16px 72px #0009 }
      dialog[open] { display:flex; flex-direction:column; animation:slide .18s ease-out }
      dialog::backdrop { background:#03071180 }
      header { display:flex; align-items:center; gap:10px; padding:10px; border-bottom:1px solid #293246; background:#161d2a }
      header strong { flex:1 }
      header button { box-shadow:none; border-radius:9px; }
      iframe { flex:1; width:100%; border:none; color-scheme:dark }
      .ss-resize { position:absolute; z-index:3; touch-action:none }
      .ss-resize.n,.ss-resize.s { left:14px; right:14px; height:8px; cursor:ns-resize }
      .ss-resize.e,.ss-resize.w { top:14px; bottom:14px; width:8px; cursor:ew-resize }
      .ss-resize.n { top:0 } .ss-resize.s { bottom:0 }
      .ss-resize.e { right:0 } .ss-resize.w { left:0 }
      .ss-resize.ne,.ss-resize.nw,.ss-resize.se,.ss-resize.sw { width:14px; height:14px }
      .ss-resize.ne { top:0; right:0; cursor:nesw-resize } .ss-resize.nw { top:0; left:0; cursor:nwse-resize }
      .ss-resize.se { bottom:0; right:0; cursor:nwse-resize } .ss-resize.sw { bottom:0; left:0; cursor:nesw-resize }
      @keyframes slide { from { opacity:0; transform:translateY(-9px) } }
      @media(prefers-reduced-motion:reduce){dialog[open],nav:not([hidden]){animation:none}}
    </style>
    <button title="SnapShare" aria-label="SnapShare account" aria-expanded="false" aria-controls="account">
      <img alt="" width="26" height="26" src="${chrome.runtime.getURL('icons/icon48.png')}">
      <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2"/></svg>
    </button>
    <nav id="account" aria-label="SnapShare" hidden></nav>
    <dialog aria-labelledby="ss-title">
      <header>
        <button aria-label="Back to account menu"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>
        <strong id="ss-title">SnapShare</strong>
        <button aria-label="Minimize account"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg></button>
        <button aria-label="Close account"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 5l14 14M5 19 19 5"/></svg></button>
      </header>
      <i class="ss-resize n" data-resize="n"></i><i class="ss-resize s" data-resize="s"></i>
      <i class="ss-resize e" data-resize="e"></i><i class="ss-resize w" data-resize="w"></i>
      <i class="ss-resize ne" data-resize="ne"></i><i class="ss-resize nw" data-resize="nw"></i>
      <i class="ss-resize se" data-resize="se"></i><i class="ss-resize sw" data-resize="sw"></i>
    </dialog>`;
  const button = shadow.querySelector('button');
  const menu = shadow.querySelector('nav');
  document.documentElement.append(host);

  let generation=0;
  function close() {
    generation++;
    menu.replaceChildren();
    menu.hidden = true;
    button.setAttribute('aria-expanded','false');
  }
  const dialog = shadow.querySelector('dialog');
  let minimized=false;
  let savedPanelStyle='';
  const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
  dialog.addEventListener('pointerdown',event=>{
    const handle=event.target.closest?.('[data-resize]');
    if (!handle || !event.isPrimary) return;
    event.preventDefault();
    const direction=handle.dataset.resize;
    const start=dialog.getBoundingClientRect();
    const x=event.clientX,y=event.clientY;
    const move=e=>{
      const dx=e.clientX-x,dy=e.clientY-y;
      let left=start.left,top=start.top,width=start.width,height=start.height;
      if (direction.includes('e')) width=clamp(start.width+dx,280,innerWidth-start.left);
      if (direction.includes('w')) {
        left=clamp(start.left+dx,0,start.right-280);
        width=start.right-left;
      }
      if (direction.includes('s')) height=clamp(start.height+dy,240,innerHeight-start.top);
      if (direction.includes('n')) {
        top=clamp(start.top+dy,0,start.bottom-240);
        height=start.bottom-top;
      }
      dialog.style.inset='auto';
      dialog.style.margin='0';
      dialog.style.right='auto';
      dialog.style.bottom='auto';
      dialog.style.left=left+'px';
      dialog.style.top=top+'px';
      dialog.style.width=width+'px';
      dialog.style.height=height+'px';
    };
    const up=()=>{
      window.removeEventListener('pointermove',move);
      window.removeEventListener('pointerup',up);
      window.removeEventListener('pointercancel',up);
    };
    window.addEventListener('pointermove',move);
    window.addEventListener('pointerup',up);
    window.addEventListener('pointercancel',up);
  });
  const [back,minimize,dismiss] = dialog.querySelectorAll('button');
  const origin = 'https://snapshare-rouge.vercel.app';
  const notice = document.createElement('p');
  notice.style.cssText='margin:24px;color:#b9c9e5;line-height:1.5';
  dialog.append(notice);
  function hidePanel() {
    generation++;
    void chrome.runtime.sendMessage({type:'SNAPSHARE_PANEL_END'}).catch(()=>{});
    dialog.querySelector('iframe')?.remove();
    dialog.close();
    minimized=false;
    if (savedPanelStyle) dialog.setAttribute('style',savedPanelStyle);
    else dialog.removeAttribute('style');
    minimize.setAttribute('aria-label','Minimize account');
    minimize.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg>';
    button.focus();
  }
  back.onclick=()=>{ hidePanel(); openMenu(); };
  minimize.onclick=()=>{
    if (!minimized) {
      savedPanelStyle=dialog.getAttribute('style')||'';
      dialog.close();
      dialog.style.inset='auto';
      dialog.style.margin='0';
      dialog.style.left='auto';
      dialog.style.top='auto';
      dialog.style.right='18px';
      dialog.style.bottom='18px';
      dialog.style.width='280px';
      dialog.style.height='240px';
      dialog.show();
      minimized=true;
      minimize.setAttribute('aria-label','Restore account');
      minimize.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 5h14v14H5z"/></svg>';
    } else {
      dialog.close();
      if (savedPanelStyle) dialog.setAttribute('style',savedPanelStyle);
      else dialog.removeAttribute('style');
      dialog.showModal();
      minimized=false;
      minimize.setAttribute('aria-label','Minimize account');
      minimize.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg>';
    }
  };
  dismiss.onclick=hidePanel;
  dialog.oncancel=e=>{ e.preventDefault(); hidePanel(); };
  dialog.onclick=e=>{
    if (e.target===dialog && e.clientX<dialog.getBoundingClientRect().left) hidePanel();
  };
  async function openPanel(path) {
    if (dialog.open) hidePanel();
    close();
    const request=generation;
    notice.hidden=false;
    notice.textContent='Opening SnapShare…';
    dialog.showModal();
    const frame=document.createElement('iframe');
    frame.title='SnapShare account';
    frame.allow='clipboard-write; web-share';
    frame.referrerPolicy='no-referrer';
    const nonce=crypto.randomUUID();
    const ready=await chrome.runtime.sendMessage({type:'SNAPSHARE_PANEL',nonce}).catch(()=>false);
    if (!dialog.open || request!==generation) return;
    if (!ready) {
      notice.textContent='Connection lost. Reload this page and try again.';
      return;
    }
    frame.onload=()=>{ notice.hidden=true; };
    setTimeout(()=>{
      if (request===generation && !notice.hidden) notice.textContent='Unable to load SnapShare. Check your connection or try another page.';
    },10000);
    frame.src=origin+path+'#panel='+nonce;
    dialog.append(frame);
  }
  function link(label,path) {
    const item=document.createElement('button');
    item.textContent=label;
    item.onclick=e=>{if(e.isTrusted) void openPanel(path)};
    menu.append(item);
    return item;
  }
  button.onclick=event=>{if(event.isTrusted) void openMenu()};
  async function openMenu() {
    if (!menu.hidden) return close();
    button.setAttribute('aria-expanded','true');
    menu.hidden = false;
    menu.textContent = 'Checking account…';
    const request=++generation;
    const session = await chrome.runtime.sendMessage({type:'SNAPSHARE_SESSION'}).catch(()=>null);
    if (request!==generation) return;
    menu.replaceChildren();
    if (session?.signedIn) {
      link('Dashboard','/dashboard');
      const caption=document.createElement('small');
      caption.textContent='Loading recent screenshots…';
      menu.append(caption);
      const items=await chrome.runtime.sendMessage({type:'SNAPSHARE_RECENT'}).catch(()=>null);
      if (request!==generation) return;
      caption.textContent=!items?'Library unavailable':items.length?'Recent screenshots':'No screenshots yet';
      for (const {id,name,thumb} of items || []) {
        const row=link('','/dashboard?view='+encodeURIComponent(id));
        row.className='recent';
        if (thumb) {
          const image=document.createElement('img');
          image.width=48; image.height=32; image.alt=''; image.src=thumb;
          row.append(image);
        }
        const text=document.createElement('span');
        text.textContent=name;
        row.append(text);
      }
    }
    else if (session?.signedIn === false) {
      link('Log in','/login');
      link('Register','/login?register');
    } else link('Open SnapShare','/dashboard');
  };
  const outside = e=>{
    if (!menu.hidden && e.target !== host) close();
  };
  document.addEventListener('pointerdown',outside,true);
  shadow.addEventListener('keydown',e=>{
    if (e.key==='Escape' && (dialog.open || !menu.hidden)) {
      e.preventDefault();
      if (dialog.open) hidePanel();
      else { close(); button.focus(); }
    }
  });
  const capture = (message,sender,reply)=>{
    if (message.type==='SNAPSHARE_OPEN_PANEL') {
      if (!message.tabId) void openPanel('/dashboard');
      else if (location.protocol==='chrome-extension:') {
        chrome.tabs.getCurrent().then(tab=>{if (tab?.id===message.tabId) void openPanel('/dashboard')});
      }
      reply(true);
      return false;
    }
    if (message.type==='SNAPSHARE_CAPTURE') queueMicrotask(()=>document.documentElement.append(host));
    if (message.type==='SNAPSHARE_HIDE_TAB') {
      close();
      if (dialog.open) hidePanel();
      host.style.setProperty('visibility','hidden','important');
      let sent = false;
      const ready = () => { if (!sent) reply(true); sent = true; };
      const timeout = setTimeout(ready,150);
      requestAnimationFrame(()=>requestAnimationFrame(()=>{ clearTimeout(timeout); ready(); }));
      return true;
    }
    if (message.type==='SNAPSHARE_SHOW_TAB') host.style.removeProperty('visibility');
  };
  chrome.runtime.onMessage.addListener(capture);
  window.__snapshareOpenAccount = openPanel;
  window.__snapshareSideTab = () => {
    if (dialog.open) hidePanel();
    delete window.__snapshareOpenAccount;
    host.remove();
    document.removeEventListener('pointerdown',outside,true);
    chrome.runtime.onMessage.removeListener(capture);
    delete window.__snapshareSideTab;
  };
})();
