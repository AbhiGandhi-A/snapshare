import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import vm from 'node:vm'

const source = await readFile(
  new URL('../public/snapshare-extension/upload-handler.js', import.meta.url),
  'utf8',
)

test('posts PNG bytes to SnapShare and returns the short share link', async () => {
  let uploaded
  const context = vm.createContext({
    atob,
    Blob,
    Uint8Array,
    fetch: async (url, options) => {
      uploaded = { url, options }
      return Response.json({ url: 'https://snapshare-rouge.vercel.app/i/330d3131-c0dc-4289-93de-d29ef067b465' })
    },
  })
  vm.runInContext(`${source}\nglobalThis.uploadImageForTest = uploadImage`, context)

  const image = new Uint8Array([0x89, 0x50, 0x4e, 0x47])
  const result = await context.uploadImageForTest(
    `data:image/png;base64,${Buffer.from(image).toString('base64')}`,
  )

  assert.equal(result.url, 'https://snapshare-rouge.vercel.app/i/330d3131-c0dc-4289-93de-d29ef067b465')
  assert.equal(
    uploaded.url,
    'https://snapshare-rouge.vercel.app/api/upload',
  )
  assert.equal(uploaded.options.method, 'POST')
  assert.equal(uploaded.options.redirect, 'error')
  const manifest = JSON.parse(await readFile(
    new URL('../public/snapshare-extension/manifest.json', import.meta.url), 'utf8',
  ))
  assert.ok(manifest.host_permissions.includes(new URL(uploaded.url).origin + '/*'))
  assert.equal(uploaded.options.headers['Content-Type'], 'image/png')
  assert.deepEqual(new Uint8Array(await uploaded.options.body.arrayBuffer()), image)
})

test('explains failed network requests', async () => {
  const upload = vm.runInNewContext(source + '\nuploadImage', {
    atob, Blob, Uint8Array,
    fetch: async () => { throw new TypeError('Failed to fetch') },
  })
  await assert.rejects(upload('data:image/png;base64,AA=='), /Cannot reach SnapShare/)
})

test('rejects non-PNG and oversized screenshots before sending a request', async () => {
  let requestCount = 0
  const context = vm.createContext({
    atob,
    Blob,
    Uint8Array,
    fetch: async () => {
      requestCount += 1
      return Response.json({ url: 'https://snapshare-rouge.vercel.app/i/330d3131-c0dc-4289-93de-d29ef067b465' })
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
