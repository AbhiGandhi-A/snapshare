import { randomBytes, randomUUID } from 'node:crypto'


export const runtime = 'nodejs'

const MAX_IMAGE_BYTES = 4 * 1024 * 1024
const BLOB_API_VERSION = '13'
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status })
}

async function readImage(request: Request): Promise<Buffer | null> {
  if (!request.body) return Buffer.alloc(0)

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_IMAGE_BYTES) {
        await reader.cancel()
        return null
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }

  return Buffer.concat(chunks)
}

export async function POST(request: Request) {
  const contentType = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase()
  if (contentType !== 'image/png') {
    return jsonError('Only PNG screenshots are supported.', 415)
  }

  const contentLength = Number(request.headers.get('content-length'))
  if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES) {
    return jsonError('Screenshot is too large. The maximum upload size is 4 MB.', 413)
  }

  let image: Buffer | null
  try {
    image = await readImage(request)
  } catch (error) {
    console.error('Could not read screenshot upload:', error)
    return jsonError('Could not read the screenshot upload.', 400)
  }

  if (!image) {
    return jsonError('Screenshot is too large. The maximum upload size is 4 MB.', 413)
  }
  if (image.length < PNG_SIGNATURE.length || !image.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
    return jsonError('The uploaded file is not a valid PNG image.', 400)
  }

  const privateUpload = request.headers.get('x-snap-private') === '1'
  if (privateUpload || /(?:^|; *)snap_member=/.test(request.headers.get("cookie") || "")) {
    const {member,sameOrigin} = await import("@/lib/member")
    const {saveShot,shareCode} = await import("@/lib/r2")
    const origin = request.headers.get('origin') || ''
    if (!sameOrigin(request) && !/^chrome-extension:\/\/[a-p]{32}$/.test(origin)) {
      return jsonError('Invalid upload origin.',403)
    }
    const user = await member()
    if (!user) return jsonError('Sign in again or sign out to share as a guest.',401)
    try {
      const id = await saveShot(user.uid,image,!privateUpload)
      return Response.json({url:new URL('/'+shareCode(id),request.url).toString()})
    } catch {
      return jsonError('Could not save this screenshot to your library.',503)
    }
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN
  if (!token) {
    return jsonError('Image sharing is not configured on the server.', 503)
  }

  const [service, product, access, storeId] = token.split('_')
  if (service !== 'vercel' || product !== 'blob' || access !== 'rw' || !storeId) {
    console.error('BLOB_READ_WRITE_TOKEN has an unsupported format.')
    return jsonError('Image sharing is not configured correctly on the server.', 503)
  }

  const imageId = randomBytes(6).toString('base64url')
  const pathname = `captures/${imageId}.png`
  const requestId = `${storeId}:${Date.now()}:${randomUUID()}`

  try {
    const blobResponse = await fetch(
      `https://vercel.com/api/blob/?${new URLSearchParams({ pathname })}`,
      {
        method: 'PUT',
        headers: {
          authorization: `Bearer ${token}`,
          'x-api-version': BLOB_API_VERSION,
          'x-api-blob-request-id': requestId,
          'x-api-blob-request-attempt': '0',
          'x-vercel-blob-store-id': storeId,
          'x-vercel-blob-access': 'public',
          'x-content-type': 'image/png',
          'x-add-random-suffix': '0',
          'x-allow-overwrite': '0',
          'x-content-length': String(image.length),
        },
        body: image,
      },
    )

    if (!blobResponse.ok) {
      console.error(`Vercel Blob upload failed with status ${blobResponse.status}.`)
      return jsonError('The image could not be uploaded. Please try again.', 502)
    }

    const result: unknown = await blobResponse.json()
    if (
      typeof result !== 'object'
      || result === null
      || !('url' in result)
      || typeof result.url !== 'string'
      || !result.url.startsWith('https://')
    ) {
      console.error('Vercel Blob returned an invalid upload response.')
      return jsonError('The image was uploaded, but no share link was returned.', 502)
    }

    return Response.json({ url: new URL(`/${imageId}`, request.url).toString() })
  } catch (error) {
    console.error('Vercel Blob upload request failed:', error)
    return jsonError('The image could not be uploaded. Please try again.', 502)
  }
}
