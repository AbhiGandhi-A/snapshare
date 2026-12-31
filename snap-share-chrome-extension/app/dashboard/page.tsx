'use client'

import {accountFetch, accountNavigate, panelHash, ask} from '@/lib/panel-client'

import {useState,useEffect,useRef} from 'react'
import {KeyRound,Camera,Images,Star,Link2,Trash2,Settings,LogOut,Upload,Download,Lock,Copy,Folder,
  Pencil,Clock,RotateCcw,X,Search,HardDrive,LoaderCircle,RefreshCw} from 'lucide-react'
import {visible,type Shot} from '@/lib/library'

type Profile = {name:string,email:string,avatar:string,password:boolean,shots:Shot[]}
const tabs = {Screenshots:Images,Favorites:Star,Shared:Link2,Trash:Trash2,Settings}
type Tab = keyof typeof tabs
const size = (n:number) => n<1048576 ? Math.ceil(n/1024)+' KB' : (n/1048576).toFixed(1)+' MB'
const image = (shot:Shot) => '/api/photo?id='+shot.id

function ShotImage({shot,className}:{shot:Shot,className:string}) {
  const ref=useRef<HTMLImageElement>(null)
  const [src,setSrc]=useState('')
  useEffect(()=>{
    const node=ref.current
    if (!panelHash() || !node) return
    let disposed=false
    let url=''
    const observer=new IntersectionObserver(entries=>{
      if (!entries.some(entry=>entry.isIntersecting)) return
      observer.disconnect()
      accountFetch(image(shot)).then(async response=>{
        if (!response.ok) return
        const blob=await response.blob()
        if (!disposed) {
          url=URL.createObjectURL(blob)
          setSrc(url)
        }
      }).catch(()=>{})
    })
    observer.observe(node)
    return ()=>{disposed=true;observer.disconnect();if(url)URL.revokeObjectURL(url)}
  },[shot.id])
  return <img ref={ref} loading="lazy" className={className} alt={shot.name} src={panelHash() ? src||undefined : image(shot)}/>
}

export default function Dashboard() {
  const [account,setAccount] = useState<Profile>()
  const [tab,setTab] = useState<Tab>('Screenshots')
  const [query,setQuery] = useState('')
  const [folder,setFolder] = useState('')
  const [days,setDays] = useState(0)
  const [large,setLarge] = useState('')
  const [selected,select] = useState<string[]>([])
  const [message,tell] = useState('')
  const [busy,setBusy] = useState(false)
  const [target,protect] = useState<Shot>()
  const passwordDialog = useRef<HTMLDialogElement>(null)
  const [preview,show] = useState<Shot>()
  const dialog = useRef<HTMLDialogElement>(null)
  const [now,tick] = useState(Date.now)

  useEffect(()=>{
    if (target) passwordDialog.current?.showModal()
  },[target])
  useEffect(()=>{
    if (!account) return
    const params = new URLSearchParams(location.search)
    const requested=params.get('protect')||params.get('view')
    if (!requested) return
    const item = account.shots.find(s=>!s.trashed && (s.id===requested || s.code===requested))
    if (!item) return
    history.replaceState(null,'','/dashboard'+panelHash())
    if (params.has('protect')) protect(item)
    else {show(item);dialog.current?.showModal()}
  },[account])

  async function load() {
    const response = await accountFetch('/api/account',{cache:'no-store'})
    if (response.status===401) return accountNavigate('/login')
    if (!response.ok) throw new Error('Could not open your library. Check the R2 configuration or retry.')
    setAccount(await response.json())
    tick(Date.now())
  }

  useEffect(()=>{
    if (panelHash()) document.body.classList.add('ss-panel')
    const refresh = ()=>load().catch(error=>tell(error.message))
    refresh()
    window.addEventListener('focus',refresh)
    const clock = setInterval(()=>tick(Date.now()),10000)
    return ()=>{window.removeEventListener('focus',refresh);clearInterval(clock)}
  },[])

  async function run(task:()=>Promise<void>) {
    setBusy(true)
    tell('')
    try { await task() } catch (error) {tell(error instanceof Error?error.message:'Please try again.')}
    finally {setBusy(false)}
  }
  async function logout() {
    if (!(await accountFetch('/api/session',{method:'DELETE'})).ok) throw new Error('Could not sign out.')
    accountNavigate(panelHash()?'/login':'/')
  }
  async function change(action:string,data:object={}) {
    const response = await accountFetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,...data})})
    if (response.status===428) throw new Error('Sign out and sign back in before deleting your account.')
    if (response.status===401) return accountNavigate('/login')
    if (!response.ok) throw new Error('Could not save changes. Please retry.')
    if (action==='deleteAccount') return logout()
    select([])
    await load()
    tell('Changes saved')
  }
  function edit(ids:string[],changes:Partial<Shot>) {
    void run(()=>change('edit',{ids,changes}))
  }
  async function move(ids:string[],current='') {
    const folder = await ask('Folder name · Leave blank to remove from folder',current)
    if (folder!==null) edit(ids,{folder})
  }
  async function remove(ids:string[]) {
    if (tab!=='Trash') return edit(ids,{trashed:true})
    if (await ask('Permanently delete these screenshots?')) void run(()=>change('purge',{ids}))
  }
  function navigate(next:Tab) {
    setTab(next);select([]);setQuery('');setFolder('');setLarge('');setDays(0);tell('')
  }
  async function upload(file:File) {
    if (file.size>4194304) throw new Error('Choose a PNG up to 4 MB.')
    const result = await accountFetch('/api/upload',{method:'POST',headers:{'Content-Type':'image/png','X-Snap-Private':'1'},body:file})
    if (!result.ok) throw new Error((await result.json()).error || 'Upload failed')
    navigate('Screenshots')
    await load()
    tell('Saved privately')
  }
  async function copyLink(shot:Shot) {
    let code=shot.code
    if (code?.length!==12) {
      const response=await accountFetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'link',id:shot.id})})
      if (!response.ok) throw new Error('Could not create a short link. Please retry.')
      code=(await response.json()).code
    }
    if (!code) throw new Error('Screenshot unavailable.')
    await navigator.clipboard.writeText(location.origin+'/'+code)
    tell('Link copied')
  }
  async function copyImage(shot:Shot) {
    const response=await accountFetch(image(shot))
    if (!response.ok) throw new Error('Image unavailable.')
    const blob=await response.blob()
    if (!navigator.clipboard?.write || typeof ClipboardItem==='undefined') throw new Error('Image copy unavailable.')
    await navigator.clipboard.write([new ClipboardItem({'image/png':blob})])
    tell('Image copied')
  }

  if (!account) return <main className="account grid min-h-dvh place-items-center p-6">
    {message?<div role="alert">{message}<button onClick={()=>run(load)}>Retry</button><button onClick={()=>run(logout)}>Sign out</button></div>:<LoaderCircle className="animate-spin"/>}
  </main>
  const {shots} = account
  const active = shots.filter(s=>!s.trashed)
  const trash = tab==='Trash'
  const results = shots.filter(s=>s.trashed===trash && (tab!=='Favorites'||s.favorite) && (tab!=='Shared'||visible(s,now))
    && (!folder||s.folder===folder) && s.name.toLowerCase().includes(query.toLowerCase())
    && (!days||now-s.created<=days*86400000) && (!large||(large==='big')===(s.bytes>=1048576)))
  const ids = results.filter(s=>selected.includes(s.id)).map(s=>s.id)
  return <main className="account min-h-dvh">
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-9">
      <header className="flex flex-wrap items-center gap-3 border-b border-border pb-5">
        <a onClick={event=>{if(panelHash()) event.preventDefault()}} href="/" className="mr-auto flex items-center gap-2 text-lg font-semibold"><span className="brand-mark"><Camera/></span>SnapShare</a>
        <button className="plain max-w-52" onClick={()=>navigate('Settings')}>
          {account.avatar && <img referrerPolicy="no-referrer" alt="" className="size-7 rounded-full object-cover" src={account.avatar}/>}
          <span className="truncate">{account.name||account.email}</span>
        </button>
        <button title="Sign out" disabled={busy} onClick={()=>run(logout)}><LogOut/>Sign out</button>
      </header>
      <div className="mt-7 grid gap-7 md:grid-cols-[185px_1fr]">
        <aside>
          <nav className="flex flex-wrap gap-1 md:grid">
            {Object.entries(tabs).map(([key,Icon])=><button key={key} aria-pressed={tab===key} onClick={()=>navigate(key as Tab)}><Icon/>{key}</button>)}
          </nav>
          <div className="mt-5 grid gap-2 text-xs text-slate-400">
            <span className="flex items-center gap-2"><HardDrive/>{size(shots.reduce((n,s)=>n+s.bytes,0))} used</span>
            <span>{active.length} screenshot{active.length===1?'':'s'} · {active.filter(s=>s.favorite).length} favorites</span>
          </div>
        </aside>
        <section className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <h1 className="mr-auto text-2xl font-semibold tracking-tight">{tab}</h1>
            {busy && <LoaderCircle className="animate-spin"/>}
            {tab!=='Settings' && <>
              <button disabled={busy} aria-label="Refresh" onClick={()=>run(load)}><RefreshCw/></button>
              <label className="primary cursor-pointer"><Upload/>Upload PNG<input type="file" className="sr-only" accept="image/png" disabled={busy} onChange={e=>{
                const file=e.target.files?.[0];e.target.value='';if(file) void run(()=>upload(file))
              }}/></label>
            </>}
          </div>
          {message && <div role="status" className="mb-4 flex items-center justify-between rounded-lg bg-blue-950 p-2"><span>{message}</span><button aria-label="Dismiss" onClick={()=>tell('')}><X/></button></div>}
          {tab==='Settings'?<form className="surface grid max-w-md gap-4 p-6" onSubmit={e=>{
            e.preventDefault()
            void run(()=>change('profile',Object.fromEntries(new FormData(e.currentTarget))))
          }}>
            <p>{account.email}</p>
            <label>Display name<input name="name" defaultValue={account.name} maxLength={80}/></label>
            <label>Profile photo URL<input name="avatar" type="url" pattern="https://.*" defaultValue={account.avatar}/></label>
            <button disabled={busy} className="primary">Save profile</button>
            {account.password && <button type="button" onClick={()=>run(async()=>{
              const {getAuth,sendPasswordResetEmail}=await import('firebase/auth')
              const {firebaseClient}=await import('@/lib/firebase-client')
              await sendPasswordResetEmail(getAuth(firebaseClient),account.email)
              tell('Check your email to change your password.')
            })}>Email password reset link</button>}
            <button type="button" disabled={busy} className="danger" onClick={async()=>{
              if(await ask('Delete your account and all screenshots permanently?')) void run(()=>change('deleteAccount'))
            }}><Trash2/>Delete account</button>
          </form>:<>
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <label className="relative min-w-44 flex-1"><Search className="absolute top-3 left-3 text-slate-400"/><input aria-label="Search screenshots" style={{paddingLeft:36}} type="search" placeholder="Search by name" value={query} onChange={e=>setQuery(e.target.value)}/></label>
              <select aria-label="Folder" value={folder} onChange={e=>setFolder(e.target.value)}><option value="">All folders</option>{Array.from(new Set(shots.map(s=>s.folder).filter(Boolean))).map(f=><option key={f}>{f}</option>)}</select>
              <select aria-label="Date" value={days} onChange={e=>setDays(+e.target.value)}><option value="0">All dates</option><option value="7">Past week</option><option value="30">Past 30 days</option></select>
              <select aria-label="Size" value={large} onChange={e=>setLarge(e.target.value)}><option value="">All sizes</option><option value="big">1 MB or more</option><option value="small">Under 1 MB</option></select>
            </div>
            {ids.length>0 && <div className="mb-4 flex flex-wrap items-center gap-2">
              {ids.length} selected
              {trash?<button onClick={()=>edit(ids,{trashed:false})}><RotateCcw/>Restore</button>:<button onClick={()=>move(ids)}><Folder/>Move</button>}
              <button onClick={()=>remove(ids)}><Trash2/>{trash?'Delete forever':'Trash'}</button>
              <button onClick={()=>select([])}>Clear</button>
            </div>}
            {!results.length && <div className="surface grid justify-items-center gap-3 px-5 py-16 text-center">
              <Images style={{width:32,height:32}} className="text-blue-400"/>
              <h2 className="text-lg">No screenshots here yet</h2>
              <p className="max-w-sm text-slate-400">{!shots.length?'Upload a PNG privately, or use Share in the signed-in extension to save a screenshot with a public link.':'Try another view or clear your filters.'}</p>
            </div>}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {results.map(s=>{
                const shared=visible(s,now)
                return <article className="surface min-w-0 overflow-hidden" key={s.id}>
                  <div className="relative">
                    <button className="preview" onClick={()=>{show(s);dialog.current?.showModal()}}><ShotImage shot={s} className="size-full object-contain"/></button>
                    <input type="checkbox" className="absolute top-3 left-3 size-4" aria-label={'Select '+s.name} checked={ids.includes(s.id)} onChange={()=>select(ids.includes(s.id)?ids.filter(id=>id!==s.id):[...ids,s.id])}/>
                    {!trash && <button title="Favorite" aria-pressed={s.favorite} className="absolute top-2 right-2" onClick={()=>edit([s.id],{favorite:!s.favorite})}><Star fill={s.favorite?'currentColor':'none'}/></button>}
                  </div>
                  <div className="grid gap-2 p-3">
                    <h2 className="truncate font-semibold" title={s.name}>{s.name}</h2>
                    <p className="truncate text-xs text-slate-400">{new Date(s.created).toLocaleDateString()} · {size(s.bytes)} {s.folder && ' · '+s.folder}</p>
                    <div className="flex flex-wrap gap-1">
                      {trash?<button onClick={()=>edit([s.id],{trashed:false})}><RotateCcw/>Restore</button>:<>
                        <button title="Rename" onClick={async()=>{const name=await ask('Screenshot name',s.name);if(name) edit([s.id],{name})}}><Pencil/></button>
                        <button title="Move to folder" onClick={()=>move([s.id],s.folder)}><Folder/></button>
                      </>}
                      <a className="icon" title="Download PNG" href={image(s)} onClick={event=>{
                        if (!panelHash()) return
                        event.preventDefault()
                        void run(async()=>{
                          const response=await accountFetch(image(s))
                          if (!response.ok) throw new Error('Download unavailable.')
                          const link=document.createElement('a')
                          link.href=URL.createObjectURL(await response.blob())
                          link.download=s.name+'.png'
                          link.click()
                          setTimeout(()=>URL.revokeObjectURL(link.href),30000)
                        })
                      }} download={s.name+'.png'}><Download/></a>
                      <button title={trash?'Delete forever':'Move to trash'} onClick={()=>remove([s.id])}><Trash2/></button>
                    </div>
                    {!trash && <div className="flex flex-wrap items-center gap-1 border-t border-border pt-2">
                      <button title="Password protection" onClick={()=>{tell('');protect(s)}}><KeyRound/>{s.protected?'Protected':'Password'}</button>
                      <button title={shared?'Copy share link':'Enable link sharing'} onClick={async()=>{
                        if(shared) await run(()=>copyLink(s))
                        else if(s.protected || await ask('Anyone with the link, including previous recipients, will be able to view this screenshot. Continue?')) edit([s.id],{shared:true,expires:0})
                      }}>{shared?<Link2/>:<Lock/>}{shared?'Shared':s.expires && s.expires<=now?'Expired':'Private'}</button>
                      {shared && <>
                        <button title="Copy image" onClick={()=>run(()=>copyImage(s))}><Copy/></button>
                        <label className="expiry-control"><Clock/><select aria-label="Link expiration" value="" onChange={e=>edit([s.id],{expires:+e.target.value?Date.now()+(+e.target.value)*3600000:0})}>
                          <option disabled value="">{s.expires?'Until '+new Date(s.expires).toLocaleString():'Expiry'}</option>
                          <option value="0">Never</option><option value="1">1 hour</option><option value="24">1 day</option><option value="168">7 days</option>
                        </select></label>
                        <button title="Make private" onClick={()=>run(()=>edit([s.id],{shared:false,expires:0}))}>Make private</button>
                      </>}
                    </div>}
                  </div>
                </article>
              })}
            </div>
          </>}
        </section>
      </div>
    </div>
    <dialog ref={passwordDialog} className="m-auto w-96 rounded-xl bg-card p-5 text-white backdrop:bg-black/75" onClose={()=>protect(undefined)}>
      {target && <form className="grid gap-4" onSubmit={e=>{
        e.preventDefault()
        const password=String(new FormData(e.currentTarget).get('password'))
        void run(async()=>{
          await change('protect',{id:target.id,password})
          passwordDialog.current?.close()
          tell('Password saved. Copy the link and send the password separately.')
          setQuery(target.name);setTab('Shared');setDays(0);setFolder('');setLarge('')
        })
      }}>
        <h2 className="text-lg font-semibold">Password-protected link</h2>
        <p className="truncate">{target.name}</p>
        <label>Link password<input type="password" name="password" required minLength={8} maxLength={128} autoComplete="new-password" placeholder="At least 8 characters"/></label>
        <p className="text-slate-400">Saving enables sharing with this password. Use a unique password and send it separately.</p>
        {message && <p role="status">{message}</p>}
        <button className="primary" disabled={busy}>Save protected link</button>
        {target.protected && <button type="button" disabled={busy} onClick={()=>run(async()=>{
          await change('protect',{id:target.id,password:''})
          passwordDialog.current?.close()
        })}>Remove password and make private</button>}
        <button type="button" onClick={()=>passwordDialog.current?.close()}>Cancel</button>
      </form>}
    </dialog>
    <dialog className="m-auto max-w-[96vw] rounded-xl bg-black p-3 backdrop:bg-black/85" ref={dialog} onClose={()=>show(undefined)}>
      <button className="absolute top-4 right-4" aria-label="Close preview" onClick={()=>dialog.current?.close()}><X/></button>
      {preview && <ShotImage shot={preview} className="max-h-[88vh] min-h-20 object-contain"/>}
    </dialog>
  </main>
}
