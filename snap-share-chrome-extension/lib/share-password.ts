import {randomBytes, scrypt, timingSafeEqual} from 'node:crypto'

function derive(password:string, salt:string) {
  return new Promise<Buffer>((resolve,reject)=>{
    scrypt(password,salt,32,{N:131072,r:8,p:1,maxmem:256*1024*1024},
      (error,key)=>error?reject(error):resolve(key))
  })
}

export async function hashPassword(password:string) {
  const salt=randomBytes(16).toString('hex')
  return salt+':'+(await derive(password,salt)).toString('hex')
}

export async function matchesPassword(password:string, stored:string) {
  const [salt,hash]=stored.split(':')
  return timingSafeEqual(await derive(password,salt),Buffer.from(hash,'hex'))
}
