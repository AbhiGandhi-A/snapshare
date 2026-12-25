async function getProviderConfig() {
  if (!chrome?.storage?.sync) return {};
  return chrome.storage.sync.get({
    uploadProvider: '',
    imgbbApiKey: '',
    cloudinaryCloudName: '',
    cloudinaryUploadPreset: '',
  });
}

async function uploadImage(dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  const config = await getProviderConfig();

  if (config.uploadProvider === 'imgbb' || (!config.uploadProvider && config.imgbbApiKey.trim())) {
    if (!config.imgbbApiKey.trim()) {
      throw new Error('Add an ImgBB API key in SnapShare options before sharing.');
    }
    const form = new FormData();
    form.append('image', blob, 'snapshare.png');
    const response = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(config.imgbbApiKey.trim())}`, { method: 'POST', body: form });
    if (!response.ok) throw new Error(`ImgBB upload failed (${response.status})`);
    const result = await response.json();
    if (!result?.success || !result?.data?.url) throw new Error('ImgBB did not return an image URL');
    return { url: result.data.url, provider: 'imgbb' };
  }
  if (
    config.uploadProvider === 'cloudinary'
    || (!config.uploadProvider && config.cloudinaryCloudName.trim() && config.cloudinaryUploadPreset.trim())
  ) {
    if (!config.cloudinaryCloudName.trim() || !config.cloudinaryUploadPreset.trim()) {
      throw new Error('Add the Cloudinary cloud name and upload preset in SnapShare options before sharing.');
    }
    const form = new FormData();
    form.append('file', blob, 'snapshare.png');
    form.append('upload_preset', config.cloudinaryUploadPreset.trim());
    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudinaryCloudName.trim())}/image/upload`, { method: 'POST', body: form });
    if (!response.ok) throw new Error(`Cloudinary upload failed (${response.status})`);
    const result = await response.json();
    if (!result?.secure_url) throw new Error('Cloudinary did not return an image URL');
    return { url: result.secure_url, provider: 'cloudinary' };
  }
  throw new Error('Configure ImgBB or Cloudinary in upload-handler.js before sharing.');
}
