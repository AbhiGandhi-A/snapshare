import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import SharedImage from './shared-image'

export const metadata: Metadata = {
  title: 'Shared screenshot — SnapShare',
  robots: { index: false, follow: false },
}

export default async function SharedImagePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    notFound()
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN
  const storeId = token?.split('_')[3]
  if (!storeId || !/^[a-z0-9-]+$/i.test(storeId)) notFound()

  const imageUrl = `https://${storeId}.public.blob.vercel-storage.com/captures/${id}.png`
  return <SharedImage imageUrl={imageUrl} />
}
