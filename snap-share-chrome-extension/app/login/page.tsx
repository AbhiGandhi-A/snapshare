'use client'

import {accountFetch, accountNavigate, panelHash} from '@/lib/panel-client'

import {useEffect,useState} from 'react'
import {Camera,ArrowRight,Eye,EyeOff,LoaderCircle} from 'lucide-react'
import {initializeAuth,inMemoryPersistence,browserPopupRedirectResolver,signInWithPopup,GoogleAuthProvider,
  createUserWithEmailAndPassword,signInWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut} from 'firebase/auth'
import {firebaseClient} from '@/lib/firebase-client'

const titles = {login:'Welcome back',register:'Create your account',reset:'Reset your password'}

export default function Login() {
  const [mode,setMode] = useState<keyof typeof titles>('login')
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const [show,setShow] = useState(false)
  const [remember,setRemember] = useState(true)
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  useEffect(()=>{
    if (panelHash()) document.body.classList.add('ss-panel')
    if (location.search==='?register') setMode('register')
    accountFetch('/api/session').then(r=>r.json()).then(data=>{
      if (data.signedIn) accountNavigate('/dashboard')
    }).catch(error=>setMessage(error.message))
  },[])

  async function submit(google=false) {
    const auth = initializeAuth(firebaseClient,{persistence:inMemoryPersistence,popupRedirectResolver:browserPopupRedirectResolver})
    setBusy(true)
    setMessage('')
    try {
      if (!google && mode==='reset') {
        await sendPasswordResetEmail(auth,email.trim())
        setMessage('If this email has an account, check your inbox for a reset link.')
        return
      }
      const {user} = google ? await signInWithPopup(auth,new GoogleAuthProvider()) :
        await (mode==='register'?createUserWithEmailAndPassword:signInWithEmailAndPassword)(auth,email.trim(),password)
      if (!user.emailVerified) {
        await sendEmailVerification(user)
        setMode('login')
        setMessage('Check your inbox. Verify your email, then sign in here.')
        return
      }
      const response = await accountFetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({token:await user.getIdToken(),remember})})
      if (!response.ok) return setMessage('Could not start a session. Check the Firebase server configuration.')
      accountNavigate('/dashboard')
    } catch (error) {
      const code = (error as {code?:string}).code || ''
      const messages:Record<string,string> = {
        'auth/popup-closed-by-user':'Google sign-in was cancelled.',
        'auth/popup-blocked':'Allow pop-ups for SnapShare and try again.',
        'auth/unauthorized-domain':'This domain needs authorization in Firebase.',
        'auth/operation-not-allowed':'This login method needs to be enabled in Firebase.',
        'auth/too-many-requests':'Too many attempts. Please wait before retrying.',
        'auth/email-already-in-use':'Try signing in or resetting your password.',
        'auth/invalid-credential':'Check your email and password and try again.',
      }
      setMessage(messages[code] || 'Unable to continue. Check your connection and try again.')
    } finally {
      await signOut(auth).catch(()=>{})
      setBusy(false)
    }
  }

  const reset = mode==='reset'
  const register = mode==='register'
  return <main className="account grid min-h-dvh place-items-center p-5">
    <section className="surface w-full max-w-sm p-7">
      <a className="flex items-center gap-2 font-semibold" onClick={event=>{if(panelHash()) event.preventDefault()}} href="/"><span className="brand-mark"><Camera size={16}/></span> SnapShare</a>
      <h1 className="mt-7 text-2xl font-semibold tracking-tight">{titles[mode]}</h1>
      <p className="my-3 text-slate-400">{reset?'We’ll email you a reset link.':'Keep your screenshots together across devices.'}</p>
      <form onSubmit={e=>{e.preventDefault();void submit()}}>
        <fieldset disabled={busy} className="grid gap-4">
          {!reset && <>
            <button className="google" type="button" onClick={()=>submit(true)}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.99.66-2.25 1.05-3.72 1.05-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23"/>
                <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88z"/>
                <path fill="#EA4335" d="M12 5.37c1.62 0 3.07.56 4.21 1.65l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.82 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37"/>
              </svg>Continue with Google
            </button>
            <div className="text-center text-xs text-slate-400">or use your email</div>
          </>}
          <label>Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label>
          {!reset && <>
            <div className="relative"><label>Password<input required minLength={register?8:1} placeholder={register?'At least 8 characters':''} type={show?'text':'password'} autoComplete={register?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)}/></label>
              <button className="plain absolute right-2 bottom-1" type="button" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(!show)}>{show?<EyeOff/>:<Eye/>}</button>
            </div>
            <div className="flex items-center justify-between text-xs"><label><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/> Remember me</label>
              {!register && <button type="button" className="plain" onClick={()=>{setMode('reset');setMessage('')}}>Forgot password?</button>}
            </div>
          </>}
          {message && <p role="status" className="text-blue-200">{message}</p>}
          <button className="primary">{reset?'Send reset link':register?'Create account':'Sign in'}{busy?<LoaderCircle className="animate-spin"/>:<ArrowRight/>}</button>
          <button type="button" className="plain" onClick={()=>{setMode(mode==='login'?'register':'login');setMessage('');setPassword('')}}>
            {mode==='login'?'New to SnapShare? Register':'Back to sign in'}
          </button>
        </fieldset>
      </form>
    </section>
  </main>
}
