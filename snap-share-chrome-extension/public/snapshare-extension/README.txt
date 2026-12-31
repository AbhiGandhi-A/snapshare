SNAPSHARE — CHROME EXTENSION (MANIFEST V3)

LOAD THE EXTENSION
1. Open chrome://extensions/ and turn on Developer mode.
2. Choose “Load unpacked” and select this folder (snapshare-extension).
3. Pin SnapShare, open an http:// or https:// webpage, and click the extension icon.
   On the Chrome Web Store and other sites that block the overlay, SnapShare opens the screenshot in a separate editor tab. Finish editing before refreshing or closing that tab.
4. Drag to select a region. Use the toolbar to annotate, Copy, Download, Share, or press Esc to close.
5. After replacing the extension files, open chrome://extensions/ and click Reload on SnapShare before testing. If capture fails, the page shows Chrome’s error and SnapShare marks its toolbar icon with an alert.

REAL SHARE LINKS
As a guest, Share uploads the selected PNG to Vercel Blob, opens a short SnapShare link in a new tab, and closes the screenshot editor. The shared page displays the image and has a button to copy its link. Uploads are limited to 4 MB. A Vercel Blob store must be connected to the SnapShare Vercel project so BLOB_READ_WRITE_TOKEN is available to the deployment.

OPTIONAL USAGE STATISTICS
Right-click SnapShare and choose Options to enable or disable usage statistics. Off by default.

Optional account
Right-click the SnapShare icon and choose Sign in / My screenshots, or use the link in Options. Use the same Chrome profile to sign in with Google or a verified email address. When signed in, Share saves new uploads to Cloudflare R2 and creates a public link. You can change access in the dashboard. Dashboard PNG uploads start private. Earlier guest shares remain separate. Copy and Download stay local.
