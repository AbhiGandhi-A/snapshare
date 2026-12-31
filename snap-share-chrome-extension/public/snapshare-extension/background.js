importScripts('upload-handler.js','capture.js','panel.js','updates.js');

const FIREBASE_API_KEY = 'AIzaSyD6zGLOaLkd7gLUtK-yi0MXpuYkVCeCtNg';
const FIREBASE_DATABASE_URL = 'https://snapsharee-default-rtdb.firebaseio.com';
const PRESENCE_ALARM = 'snapshare-presence';

async function signInPresence() {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE_API_KEY}`,
    {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({returnSecureToken: true}),
    },
  );
  const result = await response.json();
  if (!response.ok || !result.localId || !result.idToken || !result.refreshToken) {
    throw new Error('Firebase anonymous authentication failed');
  }
  await chrome.storage.local.set({
    presenceUid: result.localId,
    presenceIdToken: result.idToken,
    presenceRefreshToken: result.refreshToken,
    presenceExpires: Date.now() + Number(result.expiresIn) * 1000,
  });
  return {uid: result.localId, idToken: result.idToken};
}

async function refreshPresenceAuth(refreshToken) {
  const response = await fetch(
    `https://securetoken.googleapis.com/v1/token?key=${FIREBASE_API_KEY}`,
    {
      method: 'POST',
      headers: {'Content-Type': 'application/x-www-form-urlencoded'},
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    },
  );
  const result = await response.json();
  if (!response.ok || !result.user_id || !result.id_token || !result.refresh_token) {
    return signInPresence();
  }
  await chrome.storage.local.set({
    presenceUid: result.user_id,
    presenceIdToken: result.id_token,
    presenceRefreshToken: result.refresh_token,
    presenceExpires: Date.now() + Number(result.expires_in) * 1000,
  });
  return {uid: result.user_id, idToken: result.id_token};
}

async function getPresenceAuth() {
  const auth = await chrome.storage.local.get([
    'presenceUid',
    'presenceIdToken',
    'presenceRefreshToken',
    'presenceExpires',
  ]);
  if (auth.presenceUid && auth.presenceIdToken && auth.presenceExpires > Date.now() + 60000) {
    return {uid: auth.presenceUid, idToken: auth.presenceIdToken};
  }
  if (auth.presenceRefreshToken) {
    try {
      return await refreshPresenceAuth(auth.presenceRefreshToken);
    } catch {
      await chrome.storage.local.remove([
        'presenceUid',
        'presenceIdToken',
        'presenceRefreshToken',
        'presenceExpires',
      ]);
    }
  }
  return signInPresence();
}

async function heartbeatPresence() {
  const {metricsId} = await chrome.storage.local.get('metricsId');
  if (!metricsId) return;
  try {
    const {uid, idToken} = await getPresenceAuth();
    const response = await fetch(
      `${FIREBASE_DATABASE_URL}/presence/${encodeURIComponent(uid)}.json?auth=${encodeURIComponent(idToken)}`,
      {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({lastSeen: Date.now()}),
      },
    );
    if (!response.ok) throw new Error(`Firebase presence update failed (${response.status})`);
  } catch (error) {
    console.warn('SnapShare presence heartbeat unavailable:', error);
  }
}

async function removePresence() {
  const {presenceUid, presenceIdToken} = await chrome.storage.local.get([
    'presenceUid',
    'presenceIdToken',
  ]);
  if (!presenceUid || !presenceIdToken) return;
  try {
    await fetch(
      `${FIREBASE_DATABASE_URL}/presence/${encodeURIComponent(presenceUid)}.json?auth=${encodeURIComponent(presenceIdToken)}`,
      {method: 'DELETE'},
    );
  } catch {
    // Presence is filtered by inactivity even if removal is unreachable.
  }
  await chrome.storage.local.remove([
    'presenceUid',
    'presenceIdToken',
    'presenceRefreshToken',
    'presenceExpires',
  ]);
}

async function configurePresence() {
  const {metricsId} = await chrome.storage.local.get('metricsId');
  if (metricsId) {
    await chrome.alarms.create(PRESENCE_ALARM, {periodInMinutes: 0.5});
    void heartbeatPresence();
  } else {
    await chrome.alarms.clear(PRESENCE_ALARM);
    await removePresence();
  }
}

chrome.runtime.onStartup.addListener(configurePresence);
chrome.runtime.onInstalled.addListener(configurePresence);
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === PRESENCE_ALARM) void heartbeatPresence();
});
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.metricsId) void configurePresence();
});

async function track(event) {
  try {
    const { metricsId } = await chrome.storage.local.get('metricsId');
    if (!metricsId) return;
    await fetch(new URL('/api/events', UPLOAD_ENDPOINT), {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, id: metricsId }),
    });
  } catch {
    // Reporting must never interrupt a capture.
  }
}

const DEFAULT_ACTION_TITLE = 'Capture with SnapShare';
const isWebPage = (url) => /^https?:\/\//i.test(url || '');
const isStore = (url) => /^https?:\/\/(?:chromewebstore\.google\.com(?:\/|$)|chrome\.google\.com\/webstore(?:[/?#]|$))/i.test(url);
const editorUrl = chrome.runtime.getURL('editor.html');
const pendingImages = new Map();

async function openEditor(tab, image, full=false) {
  // Keep pixels out of URLs and disk storage. Each editor claims its image once.
  const url = (full ? chrome.runtime.getURL('full.html') : editorUrl) + '#' + crypto.randomUUID();
  pendingImages.set(url, image);
  const timeout = setTimeout(() => pendingImages.delete(url), 30000);
  try {
    await chrome.tabs.create({ windowId: tab.windowId, url });
  } catch (error) {
    clearTimeout(timeout);
    pendingImages.delete(url);
    throw error;
  }
}

async function clearActionError(tabId) {
  await Promise.all([
    chrome.action.setBadgeText({ tabId, text: '' }),
    chrome.action.setTitle({ tabId, title: DEFAULT_ACTION_TITLE }),
  ]);
}

async function markActionError(tabId, message) {
  await Promise.all([
    chrome.action.setBadgeBackgroundColor({ tabId, color: '#b42318' }),
    chrome.action.setBadgeText({ tabId, text: '!' }),
    chrome.action.setTitle({ tabId, title: message.slice(0, 180) }),
  ]);
}

async function reportCaptureError(tab, message) {
  if (isWebPage(tab.url || tab.pendingUrl) && !isStore(tab.url || tab.pendingUrl)) {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
      await chrome.tabs.sendMessage(tab.id, { type: 'SNAPSHARE_ERROR', message });
    } catch (error) {
      console.warn('SnapShare could not show an in-page error:', error);
    }
  }
  await markActionError(tab.id, message);
}

chrome.action.onClicked.addListener(async (tab) => {
  if (!Number.isInteger(tab?.id)) return;
  await clearActionError(tab.id);

  if (!isWebPage(tab.url || tab.pendingUrl)) {
    const message = 'SnapShare cannot capture this browser page. Open a regular website and try again.';
    await markActionError(tab.id, message);
    return;
  }

  try {
    // Older tabs and restricted pages may have no account tab.
    const hidden = await chrome.tabs.sendMessage(tab.id, {type:'SNAPSHARE_HIDE_TAB'}).catch(()=>false);
    let image;
    try {
      const info = isStore(tab.url || tab.pendingUrl) ? null : await geometry(tab).catch(()=>null);
      image = await captureFrame(tab,info);
    } finally {
      if (hidden) void chrome.tabs.sendMessage(tab.id, {type:'SNAPSHARE_SHOW_TAB'}).catch(()=>{});
    }
    if (typeof image !== 'string' || !image.startsWith('data:image/')) {
      throw new Error('Chrome returned no image data. Reload SnapShare and try again.');
    }
    void track('screenshot');
    if (isStore(tab.url || tab.pendingUrl)) {
      await openEditor(tab, image);
    } else {
      try {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
        await chrome.tabs.sendMessage(tab.id, { type: 'SNAPSHARE_CAPTURE', image });
        if (!hidden) {
          void chrome.scripting.executeScript({target:{tabId:tab.id},files:['account-tab.js']}).catch(()=>{});
        }
      } catch {
        await openEditor(tab, image);
      }
    }
    await clearActionError(tab.id);
  } catch (error) {
    void track('capture_failed');
    const details = error instanceof Error ? error.message : String(error);
    const message = `SnapShare could not capture this page: ${details}`;
    console.error('SnapShare capture failed:', error);
    await reportCaptureError(tab, message);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'SNAPSHARE_FINISH_ONBOARDING' && sender.tab?.id) {
    void chrome.tabs.remove(sender.tab.id);
    sendResponse({});
    return false;
  }
  if (message?.type === 'SNAPSHARE_FULL_CAPTURE' && sender.tab?.id) {
    void fullCapture(sender.tab);
    sendResponse({});
    return false;
  }
  if (message?.type === 'SNAPSHARE_RECENT') {
    recentShots().then(sendResponse,()=>sendResponse(null));
    return true;
  }
  if (message?.type === 'SNAPSHARE_SESSION') {
    fetch(new URL('/api/session', UPLOAD_ENDPOINT), {credentials:'include', cache:'no-store'})
      .then(response => response.ok ? response.json() : null)
      .then(session => sendResponse(session), () => sendResponse(null));
    return true;
  }
  if (message?.type === 'SNAPSHARE_PRESENCE_CHANGED') {
    void configurePresence();
    sendResponse({});
    return false;
  }
  if (message?.type === 'SNAPSHARE_METRIC' && ['copy', 'download'].includes(message.event)) {
    void track(message.event);
    sendResponse({});
    return false;
  }
  if (message?.type === 'SNAPSHARE_EDITOR_READY' && pendingImages.has(sender.url)) {
    const image = pendingImages.get(sender.url);
    pendingImages.delete(sender.url);
    sendResponse({ image });
    return false;
  }
  if (message?.type !== 'SNAPSHARE_UPLOAD' || typeof message.dataUrl !== 'string') return false;
  uploadImage(message.dataUrl,message.protect===true).then(async (result) => {
    void track('upload');
    if (message.protect && message.inPanel) {
      sendResponse(result);
      return;
    }
    try {
      if (Number.isInteger(sender.tab?.id)) {
        await chrome.tabs.sendMessage(sender.tab.id, { type: 'SNAPSHARE_CLOSE' });
      }
    } catch (error) {
      console.warn('SnapShare could not close the capture interface:', error);
    }
    try {
      const options = { url: result.url };
      if (message.protect===true) {
        const id=new URL(result.url).pathname.slice(1);
        options.url=new URL('/dashboard?protect='+id,UPLOAD_ENDPOINT).href;
      }
      if (Number.isInteger(sender.tab?.windowId)) options.windowId = sender.tab.windowId;
      await chrome.tabs.create(options);
      sendResponse(result);
    } catch (error) {
      console.error('SnapShare could not open the shared image:', error);
      sendResponse({ error: 'The image was uploaded, but SnapShare could not open it in a new tab.' });
    }
  }).catch((error) => {
    void track('upload_failed');
    sendResponse({ error: error.message || 'Upload failed' });
  });
  return true;
});

chrome.runtime.onInstalled.addListener(({reason}) => {
  chrome.contextMenus.create({id:'full-page',title:'Capture full page',contexts:['action']});
  chrome.contextMenus.create({
    id: 'snapshare-account-tab',
    title: 'Show or hide SnapShare side tab',
    contexts: ['action'],
  });
  chrome.contextMenus.create({
    id: 'snapshare-library',
    title: 'Sign in / My screenshots',
    contexts: ['action'],
  });
  if (reason==='install') {
    void chrome.tabs.create({url:chrome.runtime.getURL('onboarding.html')});
  }
});
chrome.contextMenus.onClicked.addListener(({menuItemId}, tab) => {
  if (menuItemId==='full-page') void fullCapture(tab);
  if (menuItemId === 'snapshare-account-tab' && tab?.id) {
    chrome.scripting.executeScript({target:{tabId:tab.id},files:['account-tab.js']})
      .catch(()=>markActionError(tab.id,'Open a regular website to show the SnapShare side tab.'));
  }
  if (menuItemId === 'snapshare-library') {
    void showLibrary(tab);
  }
});

chrome.commands.onCommand.addListener(async (command,tab)=>{
  const current=tab || (await chrome.tabs.query({active:true,lastFocusedWindow:true}))[0];
  if (command==='full-page') await fullCapture(current);
  if (command==='library') await showLibrary(current);
});

async function recentShots() {
  const options={credentials:'include',cache:'no-store'};
  const response=await fetch(new URL('/api/account?recent=1',UPLOAD_ENDPOINT),options);
  if (!response.ok) return null;
  const {shots}=await response.json();
  return Promise.all(shots.filter(s=>!s.trashed).slice(0,5).map(async ({id,name})=>{
    const item={id,name};
    try {
      const result=await fetch(new URL('/api/photo?id='+id,UPLOAD_ENDPOINT),options);
      if (!result.ok) return item;
      const bitmap=await createImageBitmap(await result.blob());
      const canvas=new OffscreenCanvas(96,64);
      const scale=Math.min(96/bitmap.width,64/bitmap.height);
      const w=bitmap.width*scale,h=bitmap.height*scale;
      canvas.getContext('2d').drawImage(bitmap,(96-w)/2,(64-h)/2,w,h);
      bitmap.close();
      item.thumb=await pngData(await canvas.convertToBlob());
    } catch { /* The dashboard link remains usable without a thumbnail. */ }
    return item;
  }));
}

async function showLibrary(tab) {
  if (!tab?.id) return;
  try {
    if (tab.url?.startsWith(chrome.runtime.getURL(''))) {
      await chrome.runtime.sendMessage({type:'SNAPSHARE_OPEN_PANEL',tabId:tab.id});
      return;
    }
    const target={tabId:tab.id};
    const [loaded]=await chrome.scripting.executeScript({target,func:()=>!!window.__snapshareOpenAccount});
    if (!loaded.result) await chrome.scripting.executeScript({target,files:['account-tab.js']});
    await chrome.tabs.sendMessage(tab.id,{type:'SNAPSHARE_OPEN_PANEL'});
  } catch {
    await markActionError(tab.id,'Open a regular page or the SnapShare editor to use your library.');
  }
}

chrome.runtime.onMessage.addListener((message,sender)=>{
  if(message.type==='SNAPSHARE_RESUME_APP' && sender.url?.startsWith(chrome.runtime.getURL('app-access.html')+'#')) {
    chrome.tabs.get(message.tabId).then(tab=>{
      if(tab.active && tab.url?.startsWith('https://admin.shopify.com/')) void fullCapture(tab);
    });
  }
});
