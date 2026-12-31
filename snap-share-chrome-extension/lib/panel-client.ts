const extensionId = process.env.NEXT_PUBLIC_SNAPSHARE_EXTENSION_ID || 'amnfaegbpkdkhofcgbhckeaijmbmlfgd'

type Reply = {status:number, image?:string, text?:string}
type Runtime = {sendMessage:(id:string,message:object,callback:(result?:Reply)=>void)=>void,lastError?:unknown}

export function panelHash() {
  if (typeof window==='undefined' || window===window.top) return ''
  return /^#panel=[a-f0-9-]{36}$/.test(location.hash) ? location.hash : ''
}

export function accountNavigate(path:string) {
  location.replace(path+panelHash())
}

export async function accountFetch(path:string, options:RequestInit={}) {
  const hash=panelHash()
  if (!hash) return fetch(path,options)
  const runtime=(window as Window & {chrome?:{runtime?:Runtime}}).chrome?.runtime
  if (!runtime) throw new Error('Open this dialog from the latest SnapShare extension.')
  let body=options.body
  if (body instanceof Blob) {
    const bytes=new Uint8Array(await body.arrayBuffer())
    let data=''
    for (let i=0;i<bytes.length;i+=16384) data+=String.fromCharCode(...bytes.subarray(i,i+16384))
    body=btoa(data)
  }
  const message={nonce:hash.slice(7),method:options.method||'GET',path,body}
  const result=await new Promise<Reply>((resolve,reject)=>{
    runtime.sendMessage(extensionId,message,response=>{
      if (runtime.lastError || !response) reject(new Error('Connection lost. Close and reopen the SnapShare menu.'))
      else resolve(response)
    })
  })
  if (result.image) return fetch(result.image)
  return new Response(result.text,{status:result.status})
}

// Browsers suppress native prompt/confirm dialogs in cross-origin frames.
export function ask(label:string, value?:string):Promise<string|null> {
  if (!panelHash()) return Promise.resolve(value===undefined ? (confirm(label)?'yes':null) : prompt(label,value))
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog')
    dialog.className='surface m-auto w-80 p-5 text-white backdrop:bg-black/70'
    const form=document.createElement('form')
    form.method='dialog'
    form.className='grid gap-4'
    const heading=document.createElement('label')
    heading.textContent=label
    const input=document.createElement('input')
    if (value!==undefined) {
      input.value=value
      heading.append(input)
    }
    const save=document.createElement('button')
    save.className='primary'
    save.value='save'
    save.textContent=value===undefined?'Confirm':'Save'
    const cancel=document.createElement('button')
    cancel.textContent='Cancel'
    cancel.type='button'
    cancel.onclick=()=>dialog.close()
    form.append(heading,save,cancel)
    dialog.append(form)
    document.querySelector('main.account')!.append(dialog)
    dialog.onclose=()=>{
      resolve(dialog.returnValue==='save' ? (value===undefined?'yes':input.value) : null)
      dialog.remove()
    }
    dialog.showModal()
    if(value!==undefined) input.select()
    else cancel.focus()
  })
}
