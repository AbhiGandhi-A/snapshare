'use client'

import { useEffect } from 'react'

async function startAnalytics() {
  // Shared screenshot URLs contain access IDs.
  if (!['/', '/privacy-policy'].includes(window.location.pathname)) return

  const { getAnalytics, isSupported } = await import('firebase/analytics')
  if (!(await isSupported())) return

  const { initializeApp } = await import('firebase/app')
  const app = initializeApp({
    apiKey: 'AIzaSyD6zGLOaLkd7gLUtK-yi0MXpuYkVCeCtNg',
    authDomain: 'snapsharee.firebaseapp.com',
    projectId: 'snapsharee',
    storageBucket: 'snapsharee.firebasestorage.app',
    messagingSenderId: '158627642501',
    appId: '1:158627642501:web:b54368d788c8e12b68fdec',
    measurementId: 'G-0XY09Q5B8Z',
  })
  getAnalytics(app)
}

export default function FirebaseAnalytics() {
  useEffect(() => {
    startAnalytics().catch(() => console.warn('Firebase Analytics unavailable'))
  }, [])

  return null
}
