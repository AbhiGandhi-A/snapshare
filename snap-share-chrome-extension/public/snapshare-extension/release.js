const params = new URLSearchParams(location.search);
const available = params.get('kind') === 'available';
const action = document.getElementById('action');
const later = document.getElementById('later');
document.querySelector('span').textContent = 'v' + params.get('version');
action.onclick = () => window.close();
if (available) {
  document.querySelector('h1').textContent = 'New update available';
  document.querySelector('p').textContent = 'Chrome has downloaded a new version of SnapShare. Save any open screenshots before updating. You can also wait until Chrome restarts.';
  later.hidden = false;
  later.onclick = () => window.close();
  action.textContent = 'Update now';
  action.onclick = () => chrome.runtime.reload();
}
