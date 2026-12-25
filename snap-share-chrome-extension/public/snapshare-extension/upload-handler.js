// Configure one provider. Keep this folder private if you add an API key.
// ImgBB: set API_KEY. Cloudinary: set CLOUDINARY_CLOUD_NAME and UPLOAD_PRESET.
const API_KEY = '';
const UPLOAD_PRESET = '';
const CLOUDINARY_CLOUD_NAME = '';

async function uploadImage(dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  if (API_KEY.trim()) {
    const form = new FormData();
    form.append('image', blob, 'snapshare.png');
    const response = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(API_KEY.trim())}`, { method: 'POST', body: form });
    if (!response.ok) throw new Error(`ImgBB upload failed (${response.status})`);
    const result = await response.json();
    if (!result?.success || !result?.data?.url) throw new Error('ImgBB did not return an image URL');
    return { url: result.data.url, provider: 'imgbb' };
  }
  if (CLOUDINARY_CLOUD_NAME.trim() && UPLOAD_PRESET.trim()) {
    const form = new FormData();
    form.append('file', blob, 'snapshare.png');
    form.append('upload_preset', UPLOAD_PRESET.trim());
    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD_NAME.trim())}/image/upload`, { method: 'POST', body: form });
    if (!response.ok) throw new Error(`Cloudinary upload failed (${response.status})`);
    const result = await response.json();
    if (!result?.secure_url) throw new Error('Cloudinary did not return an image URL');
    return { url: result.secure_url, provider: 'cloudinary' };
  }
  throw new Error('Configure ImgBB or Cloudinary in upload-handler.js before sharing.');
}
