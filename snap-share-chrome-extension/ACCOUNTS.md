# SnapShare accounts

## Deployment

1. In Firebase project `snapsharee`, enable Email/Password and Google in Authentication → Sign-in method. Select the project support email and save. Keep Anonymous enabled for optional extension analytics. In Authentication → Settings → Authorized domains, add `snapshare-rouge.vercel.app` and any development host used for sign-in.
2. Configure Firebase Admin on the server using one option in `.env.example`. The service account needs Firebase Authentication user management and existing Realtime Database analytics access. Keep the admin credentials server-side. No OAuth client secret goes into browser or extension code.
3. Use a private Cloudflare R2 bucket without public r2.dev access or custom public domains. Create fresh Object Read & Write credentials scoped to this bucket. Revoke exposed keys. Set all four CLOUDFLARE variables from `.env.example` in Vercel, including the actual bucket name. The default R2 endpoint is used. Keep BLOB_READ_WRITE_TOKEN for guest sharing.
4. Redeploy the website. Install the updated ZIP or publish the new extension version. The extension opens and sends uploads to `https://snapshare-rouge.vercel.app`. Sign in on that hostname in the same Chrome profile. A different deployment hostname requires updating the extension host permission, upload endpoint and Options link, then repackaging.
5. Leave database client access denied for private paths. The server reads presence counts with Firebase Admin. No Firebase Storage bucket or client R2 credentials are required.

## Checks after deployment

- Open /login or /login?register. Verify registration, email verification, password reset, Google sign-in, and sign-out. The dashboard lives at /dashboard.
- Upload a PNG under 4 MB to the dashboard. Try opening its image URL from another profile. Expect 404 while private. Enable link sharing, check from the other profile again, then make private or trash and confirm access stops. Restoring leaves it private. Enabling sharing again reuses the same link.
- Right-click the extension icon and choose Sign in / My screenshots. Share from the capture editor. Confirm the screenshot appears in the library after refreshing. Sign out, share again and confirm the new guest URL remains separate.
- Confirm R2 stores signed-in PNG files and each account's index under snapshare/v1. Expiry disables public access. Files remain until permanently deleted. The admin dashboard lists users and storage totals on demand.
- Run the Node tests with Node 24 using `node --test --test-isolation=none tests/*.mjs`. The R2 tests use simulated responses. Live credentials are unnecessary.
