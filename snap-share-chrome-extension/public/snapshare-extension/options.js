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

function refreshShortcuts() {
  chrome.commands.getAll(commands=>{
    const keys = new Map(commands.map(command=>[command.name,command.shortcut]));
    for (const name of ['_execute_action','full-page','library']) {
      const field = document.getElementById(name==='library'?'library-key':name);
      field.textContent = keys.has(name) ? keys.get(name) || 'Not assigned' : 'Check in Chrome';
    }
    const capture = keys.get('_execute_action');
    document.getElementById('remap').textContent = capture
      ? 'Set the trigger to Print Screen and the action to '+capture+'. Save the mapping.'
      : 'Use Change shortcuts to check or assign “Activate the extension”, then map Print Screen to that combination.';
  });
}
document.getElementById('change').onclick=()=>chrome.tabs.create({url:'chrome://extensions/shortcuts'});
window.addEventListener('focus',refreshShortcuts);
refreshShortcuts();
