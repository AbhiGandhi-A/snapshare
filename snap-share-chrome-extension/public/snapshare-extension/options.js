const toggle = document.querySelector('#analytics');
chrome.storage.local.get('metricsId').then(({metricsId}) => {
  toggle.checked = Boolean(metricsId);
  toggle.disabled = false;
});
toggle.onchange = async () => {
  toggle.disabled = true;
  try {
    if (toggle.checked) {
      await chrome.storage.local.set({metricsId: crypto.randomUUID()});
      chrome.runtime.sendMessage({type: 'SNAPSHARE_PRESENCE_CHANGED', enabled: true});
    } else {
      await chrome.storage.local.remove('metricsId');
      chrome.runtime.sendMessage({type: 'SNAPSHARE_PRESENCE_CHANGED', enabled: false});
    }
  } catch {
    toggle.checked = !toggle.checked;
  } finally {
    toggle.disabled = false;
  }
};

document.querySelector('#library').onclick=()=>window.__snapshareOpenAccount('/dashboard');
