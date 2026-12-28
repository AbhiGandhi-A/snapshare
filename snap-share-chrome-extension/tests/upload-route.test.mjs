import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { POST } from '../app/api/upload/route.ts'

const originalFetch = globalThis.fetch
const originalToken = process.env.BLOB_READ_WRITE_TOKEN
const originalConsoleError = console.error
const testToken = ['vercel', 'blob', 'rw', 'store123', 'fixture'].join('_')
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])

afterEach(() => {
  globalThis.fetch = originalFetch
  console.error = originalConsoleError
  if (originalToken === undefined) {
    delete process.env.BLOB_READ_WRITE_TOKEN
  } else {
    process.env.BLOB_READ_WRITE_TOKEN = originalToken
  }
})

function request(body = png, headers = { 'content-type': 'image/png' }) {
  return new Request('https://snapshare.test/api/upload', {
    method: 'POST',
    headers,
    body,
  })
}

test('rejects uploads that are not PNG images', async () => {
  const response = await POST(request('not an image', { 'content-type': 'text/plain' }))
  assert.equal(response.status, 415)
  assert.deepEqual(await response.json(), { error: 'Only PNG screenshots are supported.' })
})

test('rejects invalid PNG data without contacting Blob', async () => {
  globalThis.fetch = async () => assert.fail('Blob must not be called for invalid images')
  const response = await POST(request(new Uint8Array([1, 2, 3])))
  assert.equal(response.status, 400)
})

test('rejects oversized requests before reading the body', async () => {
  const oversized = {
    headers: new Headers({
      'content-type': 'image/png',
      'content-length': String(4 * 1024 * 1024 + 1),
    }),
    body: null,
    arrayBuffer: () => assert.fail('Oversized body must not be read'),
  }
  const response = await POST(oversized)
  assert.equal(response.status, 413)
})

test('returns a short SnapShare link after uploading a valid PNG', async () => {
  process.env.BLOB_READ_WRITE_TOKEN = testToken
  let uploadRequest
  globalThis.fetch = async (url, options) => {
    uploadRequest = { url: new URL(url), options }
    return Response.json({
      url: 'https://store123.public.blob.vercel-storage.com/captures/test.png',
    })
  }

  const response = await POST(request())
  assert.equal(response.status, 200)
  const { url } = await response.json()
  assert.match(url, /^https:\/\/snapshare\.test\/i\/[0-9a-f-]{36}$/)
  const imageId = url.split('/').at(-1)
  assert.equal(uploadRequest.url.origin, 'https://vercel.com')
  assert.equal(uploadRequest.url.pathname, '/api/blob/')
  assert.equal(uploadRequest.url.searchParams.get('pathname'), `captures/${imageId}.png`)
  assert.equal(uploadRequest.options.method, 'PUT')
  assert.equal(uploadRequest.options.headers.authorization, `Bearer ${testToken}`)
  assert.equal(uploadRequest.options.headers['x-vercel-blob-access'], 'public')
  assert.equal(uploadRequest.options.headers['x-content-type'], 'image/png')
  assert.deepEqual(new Uint8Array(uploadRequest.options.body), png)
})

test('reports missing Blob configuration without exposing credentials', async () => {
  delete process.env.BLOB_READ_WRITE_TOKEN
  globalThis.fetch = async () => assert.fail('Blob must not be called without a token')
  const response = await POST(request())
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), {
    error: 'Image sharing is not configured on the server.',
  })
})

test('reports Blob service failures without returning a false success', async () => {
  process.env.BLOB_READ_WRITE_TOKEN = testToken
  console.error = () => {}
  globalThis.fetch = async () => new Response('unavailable', { status: 503 })
  const response = await POST(request())
  assert.equal(response.status, 502)
  assert.deepEqual(await response.json(), {
    error: 'The image could not be uploaded. Please try again.',
  })
})

test('rejects Blob responses that do not contain a public HTTPS URL', async () => {
  process.env.BLOB_READ_WRITE_TOKEN = testToken
  console.error = () => {}
  globalThis.fetch = async () => Response.json({ url: 'http://example.test/image.png' })
  const response = await POST(request())
  assert.equal(response.status, 502)
  assert.deepEqual(await response.json(), {
    error: 'The image was uploaded, but no share link was returned.',
  })
})
