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
Click the floating SnapShare icon on the right edge of the editor. Log in, register and manage your library in the slide-out dialog. Use the back arrow to return to recent screenshots or close the dialog to resume cropping. Google may open its own account chooser. You can also use Sign in / My screenshots in Options. Use the same Chrome profile to sign in with Google or a verified email address. When signed in, Share saves new uploads to Cloudflare R2 and creates a public link. You can change access in the dashboard. Dashboard PNG uploads start private. Earlier guest shares remain separate. Copy and Download stay local.

Shortcuts (customize at chrome://extensions/shortcuts)
Alt+Shift+S — Capture and crop
Alt+Shift+F — Capture a whole scrolling page
Alt+Shift+L — Open your dashboard
Full page is also available by right-clicking the extension icon. Close the editor first and stay on the page during capture. Nested scroll areas, dynamic pages, fixed elements and restricted sites may not render fully. Save large PNGs locally. Sharing is limited to 4 MB.

Password fields
SnapShare covers identified password inputs locally. Always review the image. Plain text, images, custom controls and inaccessible frames can still expose secrets. To require a password, sign in and use the lock button instead of Share. The upload stays private until you save the protected link. Share the password separately. The owner can still see the screenshot while signed in.
