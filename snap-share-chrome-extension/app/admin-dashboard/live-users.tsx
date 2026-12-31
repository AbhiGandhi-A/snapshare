'use client'

import { useEffect, useState } from 'react'
import { Users } from 'lucide-react'
import { getApps, initializeApp } from 'firebase/app'
import { getAuth, signInAnonymously } from 'firebase/auth'
import { getDatabase, onValue, ref } from 'firebase/database'

const firebaseConfig = {
  apiKey: 'AIzaSyD6zGLOaLkd7gLUtK-yi0MXpuYkVCeCtNg',
  authDomain: 'snapsharee.firebaseapp.com',
  projectId: 'snapsharee',
  storageBucket: 'snapsharee.firebasestorage.app',
  messagingSenderId: '158627642501',
  appId: '1:158627642501:web:b54368d788c8e12b68fdec',
  databaseURL: 'https://snapsharee-default-rtdb.firebaseio.com',
}

export default function LiveUsers() {
  const [users, setUsers] = useState<Record<string, {lastSeen?: number}> | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let unsubscribe: (() => void) | undefined
    let stopped = false

    async function connect() {
      const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig)
      await signInAnonymously(getAuth(app))
      if (stopped) return
      unsubscribe = onValue(ref(getDatabase(app), 'presence'), snapshot => {
        setUsers(snapshot.val() as Record<string, {lastSeen?: number}> | null)
      })
    }

    connect().catch(() => setUsers(null))
    const clock = window.setInterval(() => setNow(Date.now()), 10000)

    return () => {
      stopped = true
      unsubscribe?.()
      window.clearInterval(clock)
    }
  }, [])

  const count = users
    ? Object.values(users).filter(user => typeof user.lastSeen === 'number' && now - user.lastSeen <= 60000).length
    : 0

  return <span className="flex gap-2 text-teal-300">
    <Users size={17}/> {count} live active installations
  </span>
}
