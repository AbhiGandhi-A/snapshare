'use client'

import { useState } from 'react'

export default function SharedImage({ imageUrl }: { imageUrl: string }) {
  const [failed,setFailed] = useState(false)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle')

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopyState('copied')
    } catch {
      setCopyState('error')
    }
  }

  return (
    <main className="min-h-screen bg-[#090a0d] px-5 py-8 text-[#f2f3f5] sm:px-8">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4">
        <a href="/" className="text-sm font-semibold tracking-tight">SnapShare</a>
        <a className="ml-auto text-sm" href="/dashboard">My screenshots</a>
        <button
          type="button"
          onClick={copyLink}
          className="rounded-lg border border-[#30343e] bg-[#171a20] px-4 py-2 text-sm hover:bg-[#20242c]"
        >
          {copyState === 'copied' ? 'Link copied' : copyState === 'error' ? 'Copy unavailable' : 'Copy link'}
        </button>
      </header>
      <section className="mx-auto mt-10 w-full max-w-5xl">
        <p className="mb-4 text-sm text-[#9297a2]">Shared screenshot</p>
        {failed ? <p>This screenshot is private, expired or unavailable.</p> : <img onError={()=>setFailed(true)}
          src={imageUrl}
          alt="Shared screenshot"
          className="h-auto max-h-[78vh] w-full rounded-xl border border-[#252a32] bg-[#101217] object-contain"
        />}
      </section>
    </main>
  )
}
