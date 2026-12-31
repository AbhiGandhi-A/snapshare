import { test } from 'node:test'
import { execFileSync } from 'node:child_process'

test('Firebase Admin loads when the runtime disables require(ESM)', () => {
  execFileSync(process.execPath, ['--no-experimental-require-module', '-e', `
    const { getAuth } = require('firebase-admin/auth')
    const { initializeApp } = require('firebase-admin/app')
    getAuth(initializeApp({ projectId: 'demo-snapshare' }))
  `], { stdio: 'ignore', cwd: new URL('../', import.meta.url) })
})
