import { Analytics } from '@vercel/analytics/next'
import FirebaseAnalytics from './firebase-analytics'
import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'SnapShare — Capture, mark up, share',
  description: 'A sharp, simple screen capture tool. Select a region, annotate it, and share in seconds.',
  applicationName: 'SnapShare',
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#0a0b0e',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="bg-background">
      <body className="font-sans antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && (
          <>
            <Analytics />
            <FirebaseAnalytics />
          </>
        )}
      </body>
    </html>
  )
}
