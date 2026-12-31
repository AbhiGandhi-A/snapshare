(async()=>{
  const key=location.hash.slice(1);
  if(!/^shopify:[a-f0-9-]{36}$/.test(key))return;
  const {pattern,tabId,windowId}=(await chrome.storage.session.get(key))[key];
  await chrome.storage.session.remove(key);
  const allow=document.getElementById('allow');
  document.getElementById('host').textContent=new URL(pattern).hostname;
  document.getElementById('cancel').onclick=()=>window.close();
  allow.disabled=false;
  allow.onclick=async()=>{
    if(!await chrome.permissions.request({origins:[pattern]}))return;
    const tab=await chrome.tabs.get(tabId);
    if(tab.windowId!==windowId || !tab.url?.startsWith('https://admin.shopify.com/'))return;
    await chrome.tabs.update(tabId,{active:true});
    await chrome.runtime.sendMessage({type:'SNAPSHARE_RESUME_APP',tabId});
    window.close();
  };
})();
