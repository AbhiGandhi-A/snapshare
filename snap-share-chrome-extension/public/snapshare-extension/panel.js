// Bind the hosted UI to a user-opened dialog in this tab. The containing
// website never receives credentials, account data, or the session cookie.
const panelOrigin = new URL(UPLOAD_ENDPOINT).origin;
const panelKey = tabId => 'panel:' + tabId;
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if (!sender.tab?.id) return false;
  if (message.type==='SNAPSHARE_PANEL_END') {
    void chrome.storage.session.remove(panelKey(sender.tab.id));
    return false;
  }
  if (message.type!=='SNAPSHARE_PANEL') return false;
  chrome.storage.session.set({[panelKey(sender.tab.id)]:message.nonce})
    .then(()=>reply(true),()=>reply(false));
  return true;
});
chrome.tabs.onRemoved.addListener(tabId=>chrome.storage.session.remove(panelKey(tabId)));

async function panelRequest(message,sender) {
  const page = new URL(sender.url);
  if (!sender.tab?.id || !sender.frameId || page.origin!==panelOrigin ||
    !['/login','/dashboard'].includes(page.pathname)) return;
  const key = panelKey(sender.tab.id);
  const {nonce,path,method,body}=message;
  if (!nonce || (await chrome.storage.session.get(key))[key]!==nonce) return;
  if (typeof method!=='string' || typeof path!=='string') return;
  const photo = method==='GET' && /^\/api\/photo\?id=[a-f0-9]{96}$/.test(path);
  if (!photo && !['GET /api/session','POST /api/session','DELETE /api/session',
    'GET /api/account','POST /api/account','POST /api/upload'].includes(method+' '+path)) return;
  const options={method,credentials:'include',cache:'no-store',redirect:'error'};
  if (method==='POST') {
    if (path==='/api/upload') {
      options.headers={'Content-Type':'image/png','X-Snap-Private':'1'};
      options.body=Uint8Array.from(atob(body),c=>c.charCodeAt(0));
    } else {
      options.headers={'Content-Type':'application/json'};
      options.body=body;
    }
  }
  const response=await fetch(panelOrigin+path,options);
  if (photo && response.ok) return {status:200,image:await pngData(await response.blob())};
  return {status:response.status,text:await response.text()};
}

chrome.runtime.onMessageExternal.addListener((message,sender,reply)=>{
  panelRequest(message,sender).then(reply,()=>reply(null));
  return true;
});
