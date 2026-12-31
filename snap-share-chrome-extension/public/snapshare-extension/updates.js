// Chrome decides when a Web Store release is ready. Never reload a capture automatically.
async function showRelease(kind, version) {
  const key = 'releaseNotice';
  const notice = kind + ':' + version;
  if ((await chrome.storage.local.get(key))[key] === notice) return;
  await chrome.windows.create({
    url: chrome.runtime.getURL('release.html') + '?' + new URLSearchParams({kind, version}),
    type: 'popup', width: 430, height: 355, focused: false,
  });
  await chrome.storage.local.set({[key]: notice});
}

chrome.runtime.onUpdateAvailable.addListener(({version}) => {
  void showRelease('available', version).catch(console.warn);
});

chrome.runtime.onInstalled.addListener(({reason, previousVersion}) => {
  const {version} = chrome.runtime.getManifest();
  if (reason === 'update' && previousVersion !== version) {
    void showRelease('installed', version).catch(console.warn);
  }
});
