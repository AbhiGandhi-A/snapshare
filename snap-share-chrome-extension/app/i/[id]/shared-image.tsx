'use client'

import { useEffect, useState } from 'react'

export default function SharedImage({ imageUrl }: { imageUrl: string }) {
  const accountImage = imageUrl.startsWith('/api/photo?')
  const [src,setSrc] = useState(accountImage?'':imageUrl)
  const [locked,setLocked] = useState(false)
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  useEffect(()=>{
    if (!accountImage) return
    const controller = new AbortController()
    let url = ''
    fetch(imageUrl,{signal:controller.signal}).then(async response=>{
      if (response.status===401) {
        setLocked(true)
        const blob=await response.blob()
        if (blob.size && !controller.signal.aborted) {
          url=URL.createObjectURL(blob)
          setSrc(url)
        }
        return
      }
      if (!response.ok) throw new Error()
      const blob = await response.blob()
      if (!controller.signal.aborted) {
        url=URL.createObjectURL(blob)
        setSrc(url)
      }
    }).catch(()=>{if (!controller.signal.aborted) setFailed(true)})
    return ()=>{controller.abort();if(url) URL.revokeObjectURL(url)}
  },[accountImage,imageUrl])
  async function unlock(password:string) {
    setBusy(true)
    try {
      const response = await fetch(imageUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})})
      if (response.status===429) return setMessage('Too many attempts. Wait a minute and retry.')
      if (response.status===401) return setMessage('Incorrect password.')
      if (!response.ok) throw new Error()
      setSrc(URL.createObjectURL(await response.blob()))
      setLocked(false)
    } catch { setMessage('Screenshot unavailable. Try again later.') }
    finally { setBusy(false) }
  }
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
        {locked && <form className="account surface mx-auto grid max-w-sm gap-4 p-6" onSubmit={e=>{
          e.preventDefault()
          void unlock(String(new FormData(e.currentTarget).get('password')))
        }}>
          <label>Screenshot password<input name="password" type="password" required maxLength={128} autoComplete="off"/></label>
          {message && <p role="alert">{message}</p>}
          <button className="primary" disabled={busy}>Unlock screenshot</button>
        </form>}
        {failed ? <p>This screenshot is private, expired or unavailable.</p> : src && <img onError={()=>setFailed(true)}
          src={src}
          alt="Shared screenshot"
          className={locked?'h-auto max-h-[78vh] w-full rounded-xl border border-[#252a32] bg-[#101217] object-contain opacity-70 blur-[14px] scale-[1.02]':'h-auto max-h-[78vh] w-full rounded-xl border border-[#252a32] bg-[#101217] object-contain'}
        />}
      </section>
    </main>
  )
}
