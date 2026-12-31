const UPLOAD_ENDPOINT = 'https://snapshare-rouge.vercel.app/api/upload';
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

async function uploadImage(dataUrl,protect=false) {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) {
    throw new Error('SnapShare could not prepare the PNG screenshot for upload.');
  }

  const binary = atob(match[1]);
  if (binary.length > MAX_IMAGE_BYTES) {
    throw new Error('This screenshot is larger than the 4 MB sharing limit.');
  }

  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  const response = await fetch(UPLOAD_ENDPOINT, {
    method: 'POST',
    redirect: 'error',
    credentials: 'include',
    headers: { 'Content-Type': 'image/png', ...(protect ? {'X-Snap-Private':'1'} : {}) },
    body: new Blob([bytes], { type: 'image/png' }),
  }).catch(() => {
    throw new Error('Cannot reach SnapShare. Check your connection and extension site access, then retry.');
  });
  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(result?.error || `Screenshot upload failed (${response.status}).`);
  }
  if (typeof result?.url !== 'string' || !result.url.startsWith('https://')) {
    throw new Error('The upload service did not return a valid share link.');
  }

  return { url: result.url };
}
