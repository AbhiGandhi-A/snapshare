'use client'

import { useEffect } from 'react'

async function startAnalytics() {
  // Shared screenshot URLs contain access IDs.
  if (!['/', '/privacy-policy'].includes(window.location.pathname)) return

  const { getAnalytics, isSupported } = await import('firebase/analytics')
  if (!(await isSupported())) return

  const {firebaseClient} = await import('@/lib/firebase-client')
  getAnalytics(firebaseClient)
}

export default function FirebaseAnalytics() {
  useEffect(() => {
    startAnalytics().catch(() => console.warn('Firebase Analytics unavailable'))
  }, [])

  return null
}
