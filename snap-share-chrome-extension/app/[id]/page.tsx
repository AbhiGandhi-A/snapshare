import {validId,validCode,legacyCode,resolveCode,shortenExisting} from '@/lib/r2'
import { notFound, redirect } from 'next/navigation'
import SharedImage from '../i/[id]/shared-image'

export default async function ShortSharedImagePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (validId.test(id) || legacyCode.test(id)) {
    const original=validId.test(id) ? id : await resolveCode(id)
    if (!original) notFound()
    const code=await shortenExisting(original)
    if (!code) notFound()
    redirect('/'+code)
  }
  if (validCode.test(id)) return <SharedImage imageUrl={'/api/photo?id='+id} />
  if (!/^[A-Za-z0-9_-]{8}$/.test(id)) notFound()

  const token = process.env.BLOB_READ_WRITE_TOKEN
  const storeId = token?.split('_')[3]
  if (!storeId || !/^[a-z0-9-]+$/i.test(storeId)) notFound()

  const imageUrl = `https://${storeId}.public.blob.vercel-storage.com/captures/${id}.png`
  return <SharedImage imageUrl={imageUrl} />
}
