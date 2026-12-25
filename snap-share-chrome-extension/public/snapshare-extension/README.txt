SNAPSHARE — CHROME EXTENSION (MANIFEST V3)

LOAD THE EXTENSION
1. Open chrome://extensions/ and turn on Developer mode.
2. Choose “Load unpacked” and select this folder (snapshare-extension).
3. Pin SnapShare, open an http:// or https:// webpage, and click the extension icon.
4. Drag to select a region. Use the toolbar to annotate, Copy, Download, Share, or press Esc to close.
5. After replacing the extension files, open chrome://extensions/ and click Reload on SnapShare before testing. If capture fails, the page shows Chrome’s error and SnapShare marks its toolbar icon with an alert.

REAL SHARE LINKS (OPTIONAL)
Open upload-handler.js and configure exactly one provider:
• ImgBB: set API_KEY to your ImgBB API key.
• Cloudinary: set CLOUDINARY_CLOUD_NAME and UPLOAD_PRESET for an unsigned image preset.
Then reload the extension from chrome://extensions/. ImgBB unsigned upload keys are visible to anyone who can inspect this unpacked extension; use a restricted key and avoid capturing confidential information. Cloudinary unsigned presets also permit uploads and should be restricted in the provider console.

A provider must be configured before Share can upload an image. If neither provider is configured, Share displays a setup error instead of creating a local preview. Extension capture and upload are initiated only when you click the toolbar icon and explicitly press Share.
