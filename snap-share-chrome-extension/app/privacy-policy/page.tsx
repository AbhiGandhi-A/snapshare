import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Privacy Policy — SnapShare',
  description: 'Learn how the SnapShare Chrome extension handles screenshots, permissions, and image sharing.',
}

const sections = [
  {
    title: 'What SnapShare handles',
    paragraphs: [
      'SnapShare does not require an account. When you click the extension button, it captures the visible contents of the active tab so you can select and annotate a region. The capture and annotations are handled in your browser.',
      'Full-page capture scrolls the active page and combines visible sections locally. SnapShare covers recognizable password inputs using field positions without reading their values. Plain text, images, custom controls and embedded frames may still show sensitive information. Review every capture before sharing.',
      'SnapShare does not capture tabs in the background, read your browsing history, or automatically transmit screenshots. The extension does not use Chrome storage to retain captures or personal information.',
    ],
  },
  {
    title: 'Copying and downloading',
    paragraphs: [
      'If you choose Copy, SnapShare writes the finished image to your clipboard. It does not read clipboard contents. If you choose Download, the image is saved through your browser’s normal download flow.',
    ],
  },
  {
    title: 'Optional image sharing',
    paragraphs: [
      'When you choose Share as a guest, SnapShare sends the selected PNG to SnapShare’s Vercel Blob storage service and returns a public link. Anyone with that link can view the image. Screenshots may contain information visible in the captured page, so review the selected area before sharing.',
      'Guest uploads are stored in SnapShare’s Vercel Blob store and remain available until removed by the service operator. The upload is limited to 4 MB. Do not share sensitive information.',
    ],
  },
  {
    title: 'Optional accounts and screenshot history',
    paragraphs: [
      'Firebase Authentication handles email or Google sign-in, account details and verification. SnapShare uses an HTTP-only session cookie. Remember me keeps you signed in for up to 14 days.',
      'Signed-in uploads and library metadata are stored in a private Cloudflare R2 bucket. Dashboard uploads start private. Extension Share creates a link anyone can use until you make it private, set an expiry or trash the image. Signing in does not import earlier guest uploads.',
      'Opening the signed-in sidebar requests up to five recent screenshots and their names. The extension creates previews locally. Password links require a separate password for visitors. SnapShare stores a salted password hash with the library and counts unlock attempts to limit repeated guesses.',
      'Trash retains files until you permanently delete them or delete your account. Expiring a link does not delete the file. Copies already downloaded cannot be recalled. Administrators can view account details and storage totals. An optional profile image URL loads from its host in your browser.',
    ],
  },
  {
    title: 'Permissions',
    paragraphs: [
      "After you use the extension on a regular website, a content script displays the SnapShare account shortcut on the right edge. Opening it checks your sign-in status with SnapShare without sending the page address or contents.",
      'SnapShare uses activeTab and scripting to capture the visible active tab and show the selection and annotation interface after you click the extension. It uses clipboardWrite only when you choose Copy. Chrome session storage temporarily associates the account dialog with its tab. The extension accepts account requests from the SnapShare website in that dialog. The usage statistics identifier is stored only when you opt in.',
    ],
  },
  {
    title: 'Optional usage statistics',
    paragraphs: [
      'Usage statistics are off by default. In extension options, you can allow SnapShare to send capture, upload, copy, download and failure events with a random installation ID to our server. We use aggregate counts for up to 32 days and an anonymous, temporary installation identifier to show whether usage statistics are currently active. Live presence heartbeats stop after 60 seconds without a 30-second heartbeat. Events may also be sent to Google Analytics with a pseudonymous identifier. Statistics exclude screenshot contents, tab URLs and clipboard data. Turn statistics off to stop sending events and remove the local and live identifiers.',
    ],
  },
  {
    title: 'Your choices and this policy',
    paragraphs: [
      'You can close the capture interface at any time and remove the extension through Chrome’s extension settings. Images you have copied or downloaded are managed by your browser and device. This policy may be updated when SnapShare’s behavior changes; the latest revision date is shown above.',
    ],
  },
]

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-5">
          <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight" aria-label="SnapShare home">
            <span className="grid size-8 place-items-center rounded-lg border border-border bg-card text-primary" aria-hidden="true">S</span>
            <span>snapshare</span>
          </Link>
          <Link href="/" className="rounded-md border border-border px-3 py-2 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            Back to SnapShare
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12 sm:py-16">
        <article className="max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">SnapShare · Chrome extension</p>
          <h1 className="mt-4 text-balance text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">Privacy Policy</h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Effective date: <time dateTime="2026-12-31">December 31, 2026</time>
          </p>
          <p className="mt-8 text-base leading-7 text-muted-foreground">
            This policy explains how the SnapShare Chrome extension handles information when you capture, annotate, copy, download, or choose to share an image.
          </p>

          <div className="mt-10 flex flex-col gap-9 border-t border-border pt-8">
            {sections.map((section) => (
              <section key={section.title} aria-labelledby={section.title.toLowerCase().replaceAll(' ', '-') }>
                <h2 id={section.title.toLowerCase().replaceAll(' ', '-')} className="text-xl font-semibold tracking-tight">
                  {section.title}
                </h2>
                <div className="mt-3 flex flex-col gap-3 text-sm leading-7 text-muted-foreground sm:text-base">
                  {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                </div>
              </section>
            ))}
          </div>

          <div className="mt-12 border-t border-border pt-6 text-sm leading-7 text-muted-foreground">
            <p>
              For privacy questions, contact the developer through the support contact shown on the SnapShare Chrome Web Store listing.
            </p>
            <Link href="/" className="mt-4 inline-flex rounded-md text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              Return to SnapShare
            </Link>
          </div>
        </article>
      </main>
    </div>
  )
}
