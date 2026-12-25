const provider = document.getElementById('provider');
const imgbbKey = document.getElementById('imgbb-key');
const cloudName = document.getElementById('cloud-name');
const uploadPreset = document.getElementById('upload-preset');
const status = document.getElementById('status');

chrome.storage.sync.get({
  uploadProvider: '',
  imgbbApiKey: '',
  cloudinaryCloudName: '',
  cloudinaryUploadPreset: '',
}, (config) => {
  provider.value = config.uploadProvider;
  imgbbKey.value = config.imgbbApiKey;
  cloudName.value = config.cloudinaryCloudName;
  uploadPreset.value = config.cloudinaryUploadPreset;
  updateFields();
});

function updateFields() {
  document.getElementById('imgbb-fields').hidden = provider.value !== 'imgbb';
  document.getElementById('cloudinary-fields').hidden = provider.value !== 'cloudinary';
}

provider.addEventListener('change', updateFields);
document.getElementById('save').addEventListener('click', () => {
  chrome.storage.sync.set({
    uploadProvider: provider.value,
    imgbbApiKey: imgbbKey.value.trim(),
    cloudinaryCloudName: cloudName.value.trim(),
    cloudinaryUploadPreset: uploadPreset.value.trim(),
  }, () => {
    status.textContent = chrome.runtime.lastError ? 'Could not save settings.' : 'Settings saved.';
  });
});
