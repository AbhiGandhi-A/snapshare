import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import vm from 'node:vm'

const source = await readFile(
  new URL('../public/snapshare-extension/upload-handler.js', import.meta.url),
  'utf8',
)

test('posts PNG bytes to SnapShare and returns the Vercel Blob link', async () => {
  let uploaded
  const context = vm.createContext({
    atob,
    Blob,
    Uint8Array,
    fetch: async (url, options) => {
      uploaded = { url, options }
      return Response.json({ url: 'https://store.public.blob.vercel-storage.com/captures/image.png' })
    },
  })
  vm.runInContext(`${source}\nglobalThis.uploadImageForTest = uploadImage`, context)

  const image = new Uint8Array([0x89, 0x50, 0x4e, 0x47])
  const result = await context.uploadImageForTest(
    `data:image/png;base64,${Buffer.from(image).toString('base64')}`,
  )

  assert.equal(result.url, 'https://store.public.blob.vercel-storage.com/captures/image.png')
  assert.equal(
    uploaded.url,
    'https://snapshare-git-main-abhigandhi408-6415s-projects.vercel.app/api/upload',
  )
  assert.equal(uploaded.options.method, 'POST')
  assert.equal(uploaded.options.headers['Content-Type'], 'image/png')
  assert.deepEqual(new Uint8Array(await uploaded.options.body.arrayBuffer()), image)
})

test('rejects non-PNG and oversized screenshots before sending a request', async () => {
  let requestCount = 0
  const context = vm.createContext({
    atob,
    Blob,
    Uint8Array,
    fetch: async () => {
      requestCount += 1
      return Response.json({ url: 'https://store.public.blob.vercel-storage.com/image.png' })
    },
  })
  vm.runInContext(`${source}\nglobalThis.uploadImageForTest = uploadImage`, context)

  await assert.rejects(
    context.uploadImageForTest('data:image/jpeg;base64,AA=='),
    /could not prepare the PNG/,
  )
  await assert.rejects(
    context.uploadImageForTest(`data:image/png;base64,${'A'.repeat(5_592_408)}`),
    /larger than the 4 MB sharing limit/,
  )
  assert.equal(requestCount, 0)
})
