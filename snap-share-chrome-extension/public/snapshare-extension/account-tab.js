(() => {
  if (window.__snapshareSideTab) {
    window.__snapshareSideTab();
    return;
  }
  const host = document.createElement('div');
  const shadow = host.attachShadow({mode:'closed'});
  shadow.innerHTML = `
    <style>
      :host { all:initial!important; position:fixed!important; right:0!important; top:38vh!important; z-index:2147483647!important; }
      button { display:flex; align-items:center; gap:9px; background:#171d2a; border:1px solid #ffffff26; border-radius:13px 0 0 13px; padding:8px; cursor:pointer; color:#edf2ff; box-shadow:0 4px 16px #0004 }
      button:hover,button[aria-expanded=true] { background:#263555 }
      button:focus-visible,a:focus-visible { outline:2px solid #87a9ff }
      nav { position:absolute; top:calc(100% + 6px); right:6px; width:min(250px,85vw); max-height:calc(62vh - 76px); overflow:auto; padding:6px; border:1px solid #333c50; border-radius:12px; background:#151b27; box-shadow:0 8px 26px #0005; color:#bdc9dd; font:13px/1.5 system-ui; }
      nav:not([hidden]) { animation:slide .18s ease-out }
      a { display:block; color:#edf2ff; text-decoration:none; padding:9px 12px; border-radius:7px; font-weight:550 }
      small { display:block; padding:10px 12px 4px; color:#a5b3cd; border-top:1px solid #343f52 }
      a.recent { display:flex; gap:10px; align-items:center; padding:7px; }
      .recent img { border-radius:5px; background:#080b11; }
      .recent span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      a:hover { background:#293957 }
      @keyframes slide { from { opacity:0; transform:translateY(-9px) } }
      @media(prefers-reduced-motion:reduce){nav:not([hidden]){animation:none}}
    </style>
    <button title="SnapShare" aria-label="SnapShare account" aria-expanded="false" aria-controls="account">
      <img alt="" width="26" height="26" src="${chrome.runtime.getURL('icons/icon48.png')}">
      <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2"/></svg>
    </button>
    <nav id="account" aria-label="SnapShare" hidden></nav>`;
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
  function link(label,path) {
    const a = document.createElement('a');
    a.textContent = label;
    a.href = 'https://snapshare-rouge.vercel.app'+path;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.onclick = close;
    menu.append(a);
    return a;
  }
  button.onclick = async event => {
    if (!event.isTrusted) return;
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
    if (e.key==='Escape') { close(); button.focus(); }
  });
  const capture = (message,sender,reply)=>{
    if (message.type==='SNAPSHARE_CAPTURE') queueMicrotask(()=>document.documentElement.append(host));
    if (message.type==='SNAPSHARE_HIDE_TAB') {
      close();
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
  window.__snapshareSideTab = () => {
    host.remove();
    document.removeEventListener('pointerdown',outside,true);
    chrome.runtime.onMessage.removeListener(capture);
    delete window.__snapshareSideTab;
  };
})();
