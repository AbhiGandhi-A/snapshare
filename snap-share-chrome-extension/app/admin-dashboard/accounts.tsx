'use client'
import {useState} from 'react'
import {members,suspend,usage} from './actions'

type Row = Awaited<ReturnType<typeof members>>['rows'][number] & {storage?:string}

export default function Accounts() {
  const [rows,setRows] = useState<Row[]>()
  const [status,setStatus] = useState('')
  async function perform(task:()=>Promise<void>) {
    setStatus('Loading…')
    try {await task();setStatus('')} catch {setStatus('Request failed. Check server permissions and retry.')}
  }
  async function load() {
    const users:Row[]=[]
    let cursor:string|undefined
    do {
      const page = await members(cursor)
      users.push(...page.rows)
      cursor=page.next
    } while(cursor)
    setRows(users.sort((a,b)=>b.created-a.created))
  }
  const week = Date.now()-7*86400000
  return <section className="surface mt-5 overflow-auto rounded-xl border border-border p-5">
    <button className="header-cta cursor-pointer" onClick={()=>perform(load)}>View registered users</button> {status}
    {rows && <>
      <p className="my-4">{rows.length} registered · {rows.filter(r=>r.created>=week).length} new this week · {rows.filter(r=>r.last>=week).length} signed in this week</p>
      <table className="w-full whitespace-nowrap text-left">
        <thead><tr><th>Email</th><th>Registered</th><th>Uploads including trash</th><th>Access</th></tr></thead>
        <tbody>{rows.map(row=><tr key={row.uid}>
          <td>{row.email}</td><td>{new Date(row.created).toLocaleDateString()}</td>
          <td><button className="header-cta cursor-pointer" onClick={()=>perform(async()=>{
            const result=await usage(row.uid)
            setRows(rows.map(r=>r.uid===row.uid?{...r,storage:result.count+' files · '+(result.bytes/1048576).toFixed(2)+' MB'}:r))
          })}>{row.storage||'Check usage'}</button></td>
          <td><button className="header-cta cursor-pointer" onClick={()=>perform(async()=>{
            if (!confirm('Change access for '+row.email+'?')) return
            await suspend(row.uid,!row.disabled)
            await load()
          })}>{row.disabled?'Enable':'Suspend'}</button></td>
        </tr>)}</tbody>
      </table>
    </>}
  </section>
}
