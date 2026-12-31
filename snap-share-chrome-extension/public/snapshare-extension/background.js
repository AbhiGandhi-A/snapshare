importScripts('upload-handler.js');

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

async function openEditor(tab, image) {
  // Keep pixels out of URLs and disk storage. Each editor claims its image once.
  const url = editorUrl + '#' + crypto.randomUUID();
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
    const image = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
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
  uploadImage(message.dataUrl).then(async (result) => {
    void track('upload');
    try {
      if (Number.isInteger(sender.tab?.id)) {
        await chrome.tabs.sendMessage(sender.tab.id, { type: 'SNAPSHARE_CLOSE' });
      }
    } catch (error) {
      console.warn('SnapShare could not close the capture interface:', error);
    }
    try {
      const options = { url: result.url };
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
