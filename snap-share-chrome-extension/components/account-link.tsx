'use client'
import {useEffect,useState} from 'react'
import {CircleUserRound} from 'lucide-react'

export default function AccountLink() {
  const [signed,setSigned] = useState(false)
  useEffect(()=>{
    const refresh = () => fetch('/api/session').then(r=>r.json()).then(data=>setSigned(data.signedIn)).catch(()=>{})
    refresh()
    window.addEventListener('focus',refresh)
    return ()=>window.removeEventListener('focus',refresh)
  },[])
  return <a className="header-cta" href={signed?'/dashboard':'/login'}>
    <CircleUserRound size={16}/>{signed?'Library':'Sign in'}
  </a>
}
