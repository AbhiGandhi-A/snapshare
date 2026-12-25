importScripts('upload-handler.js');

const DEFAULT_ACTION_TITLE = 'Capture with SnapShare';
const isWebPage = (url) => /^https?:\/\//i.test(url || '');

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
  if (isWebPage(tab.url || tab.pendingUrl)) {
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
    await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ['content.css'] });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    await chrome.tabs.sendMessage(tab.id, { type: 'SNAPSHARE_CAPTURE', image });
    await clearActionError(tab.id);
  } catch (error) {
    const details = error instanceof Error ? error.message : String(error);
    const message = `SnapShare could not capture this page: ${details}`;
    console.error('SnapShare capture failed:', error);
    await reportCaptureError(tab, message);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'SNAPSHARE_UPLOAD' || typeof message.dataUrl !== 'string') return false;
  uploadImage(message.dataUrl).then(sendResponse).catch((error) => sendResponse({ error: error.message || 'Upload failed' }));
  return true;
});
