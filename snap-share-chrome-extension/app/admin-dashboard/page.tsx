import { Camera, Images, Copy, Download, CloudAlert, ScanLine, Users } from 'lucide-react'
import { authenticated, login, logout } from './actions'
import { configured, report } from '@/lib/metrics'

export const metadata = {title: 'SnapShare · Admin', robots: {index: false, follow: false}}
const labels = ['Screenshots', 'Images uploaded', 'Clipboard copies', 'Downloads started', 'Failed uploads', 'Failed captures']
const icons = [Camera, Images, Copy, Download, CloudAlert, ScanLine]
const panel = 'rounded-2xl border border-white/10 bg-[#12151d] p-5'
const field = 'block w-full rounded-lg bg-black/30 border border-white/15 p-3 mt-2 focus:border-blue-400'
const errors: Record<string,string> = {
  setup: 'Analytics storage is unavailable. Check the server configuration.',
  invalid: 'Incorrect username or password.',
  limit: 'Too many attempts. Try again in five minutes.',
}

export default async function Admin({searchParams}: {searchParams: Promise<{days?: string, error?: string}>}) {
  const params = await searchParams
  const days = params.days === '30' ? 30 : 7
  let data
  let error = configured ? params.error : 'setup'
  try {
    if (await authenticated()) data = await report(days)
  } catch { error = 'setup' }

  if (!data) return <main className="grid min-h-screen place-items-center p-6">
    <form action={login} className={panel + ' grid w-full max-w-sm gap-5 text-sm'}>
      <span className="text-blue-400 font-semibold">SnapShare / Admin</span>
      <h1 className="text-2xl font-semibold">Sign in to analytics</h1>
      <label>Username<input className={field} name="username" autoComplete="username" required /></label>
      <label>Password<input className={field} name="password" type="password" autoComplete="current-password" maxLength={128} required /></label>
      {error && Object.hasOwn(errors,error) && <p role="alert" className="text-amber-300">{errors[error]}</p>}
      <button className="rounded-lg bg-blue-600 p-3 font-semibold cursor-pointer hover:bg-blue-500">Sign in</button>
    </form>
  </main>

  const {daily, totals, unique} = data
  const max = Math.max(1, ...daily.map(day => day.values[0]))
  return <main className="mx-auto max-w-6xl px-5 py-10 text-sm">
    <header className="flex justify-between border-b border-white/10 pb-5">
      <strong>SnapShare <span className="text-blue-400">/ Admin</span></strong>
      <form action={logout}><button className="cursor-pointer text-slate-300 hover:text-white">Sign out</button></form>
    </header>
    <section className="my-8 flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="text-3xl font-semibold tracking-tight">Extension activity</h1>
        <p className="mt-2 text-slate-400">Opted-in installations · {daily[0].date} to {daily[days-1].date} UTC</p></div>
      <nav>{[7,30].map(n => <a key={n} href={'?days='+n} className={'rounded-lg px-4 py-2 '+(n===days?'bg-blue-600':'text-slate-400')}>{n} days</a>)}</nav>
    </section>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {labels.map((label,i) => {
        const Icon = icons[i]
        return <article className={panel} key={label}>
          <Icon size={19} className={i<4?'text-blue-400':'text-amber-400'}/>
          <p className="mt-4 text-slate-400">{label}</p>
          <strong className="text-3xl tabular-nums">{totals[i].toLocaleString('en-US')}</strong>
        </article>
      })}
    </div>
    <section className={panel+' my-4'}>
      <div className="flex flex-wrap justify-between gap-3"><h2 className="font-semibold">Daily screenshots</h2>
        <span className="flex gap-2 text-teal-300"><Users size={17}/> {unique} estimated active installations</span></div>
      {!totals.some(Boolean) && <p className="mt-6 text-slate-400">No events received in this period.</p>}
      <div className="mt-6 flex h-40 items-end gap-1" aria-hidden>
        {daily.map(({date,values}) => <div key={date} title={date+' · '+values[0]} className="flex-1 rounded-t bg-blue-500 hover:bg-blue-300" style={{height: Math.max(1,values[0]/max*100)+'%'}}/>)}
      </div>
      <div className="flex justify-between pt-2 text-slate-400"><span>{daily[0].date}</span><span>Today</span></div>
    </section>
    <div className={panel+' overflow-x-auto'}>
      <table className="w-full whitespace-nowrap text-right tabular-nums">
        <caption className="text-left font-semibold mb-4">Daily breakdown</caption>
        <thead className="text-slate-400"><tr><th className="text-left">Date</th>{labels.map(label=><th className="pl-5" key={label}>{label}</th>)}</tr></thead>
        <tbody>{daily.reverse().map(({date,values})=><tr key={date} className="border-t border-white/5"><td className="text-left py-3">{date}</td>{values.map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody>
      </table>
    </div>
  </main>
}
