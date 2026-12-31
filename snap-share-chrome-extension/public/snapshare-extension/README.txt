SNAPSHARE — CHROME EXTENSION (MANIFEST V3)

LOAD THE EXTENSION
1. Open chrome://extensions/ and turn on Developer mode.
2. Choose “Load unpacked” and select this folder (snapshare-extension).
3. Pin SnapShare, open an http:// or https:// webpage, and click the extension icon.
   On the Chrome Web Store and other sites that block the overlay, SnapShare opens the screenshot in a separate editor tab. Finish editing before refreshing or closing that tab.
4. Drag to select a region. Use the toolbar to annotate, Copy, Download, Share, or press Esc to close.
5. After replacing the extension files, open chrome://extensions/ and click Reload on SnapShare before testing. If capture fails, the page shows Chrome’s error and SnapShare marks its toolbar icon with an alert.

REAL SHARE LINKS
Share uploads the selected PNG to the SnapShare Vercel Blob service, opens a short SnapShare link in a new tab, and closes the screenshot editor. The shared page displays the image and has a button to copy its link. Uploads are limited to 4 MB. A Vercel Blob store must be connected to the SnapShare Vercel project so BLOB_READ_WRITE_TOKEN is available to the deployment.

OPTIONAL USAGE STATISTICS
Right-click SnapShare and choose Options to enable or disable usage statistics. Off by default.
