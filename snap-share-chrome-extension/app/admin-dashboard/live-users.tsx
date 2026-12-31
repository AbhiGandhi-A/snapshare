'use client'
import {useEffect,useState} from 'react'
import {Users} from 'lucide-react'
import {liveCount} from './actions'

export default function LiveUsers() {
  const [count,setCount] = useState<number|null>(null)
  useEffect(()=>{
    const refresh = ()=>liveCount().then(setCount).catch(()=>setCount(null))
    refresh()
    const timer = setInterval(refresh,15000)
    return ()=>clearInterval(timer)
  },[])
  return <span className="flex gap-2 text-teal-300">
    <Users size={17}/> {count??'—'} live active installations
  </span>
}
