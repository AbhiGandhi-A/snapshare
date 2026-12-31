const statusLine=document.querySelector('p');
async function preview() {
  const {image}=await chrome.runtime.sendMessage({type:'SNAPSHARE_EDITOR_READY'});
  if (!image) throw new Error('Preview expired.');
  document.querySelector('img').src=image;
  const save=document.querySelector('#save');
  save.href=image;
  save.onclick=()=>chrome.runtime.sendMessage({type:'SNAPSHARE_METRIC',event:'download'});
  statusLine.textContent='Review sensitive information before sharing. Public links are visible to anyone with the link.';
  document.querySelector('#copy').onclick=async()=>{
    try {
      await navigator.clipboard.write([new ClipboardItem({'image/png':fetch(image).then(r=>r.blob())})]);
      statusLine.textContent='Copied';
      void chrome.runtime.sendMessage({type:'SNAPSHARE_METRIC',event:'copy'});
    } catch {statusLine.textContent='Copy unavailable. Save PNG instead.'}
  };
  for(const id of ['share','protect']) {
    const button=document.getElementById(id);
    button.onclick=async()=>{
      if (image.length>5592430) {statusLine.textContent='Sharing is limited to 4 MB. Save PNG instead.';return;}
      button.disabled=true;
      try {
        const result=await chrome.runtime.sendMessage({type:'SNAPSHARE_UPLOAD',dataUrl:image,protect:id==='protect',inPanel:!!window.__snapshareOpenAccount});
        if (id==='protect' && result.url && window.__snapshareOpenAccount) {
          await window.__snapshareOpenAccount('/dashboard?protect='+new URL(result.url).pathname.slice(1));
        }
        statusLine.textContent=result.error || 'Upload complete';
      } catch {statusLine.textContent='Upload unavailable.'}
      finally {button.disabled=false;}
    };
  }
}
preview().catch(()=>statusLine.textContent='Preview expired. Capture the page again.');
