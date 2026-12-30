// 同服版由 APK 固定 HTTPS 服务地址。试玩地址仅保留在该设备的单独命名空间。
export const device=globalThis.location?.origin==='https://appassets.androidplatform.net'&&globalThis.WindHarbor||null
export const fixedOrigin=String(device?.serverOrigin?.()||'')
const SERVER='windharbor.address.1'
export function normalizeHost(value){
  const plain=String(value||'').trim().replace(/^http:\/\//i,'').replace(/\/$/,'')
  if(!plain)return String(value||'').trim()?null:''
  const m=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?::(\d{1,5}))?$/.exec(plain)
  if(!m)return null
  const [a,b,c,d,p]=m.slice(1).map((v,i)=>i===4&&v===undefined?4173:Number(v))
  if(p<1024||p>65535||[a,b,c,d].some(x=>x>255))return null
  if(a!==10&&!(a===192&&b===168)&&!(a===172&&b>=16&&b<=31))return null
  return [a,b,c,d].join('.')+':'+p
}
export function address(){
  if(fixedOrigin)return fixedOrigin
  try{return normalizeHost(localStorage.getItem(SERVER))||''}catch{return ''}
}
export function selectHost(raw){
  if(fixedOrigin)throw Error('同服版的服务器由安装包指定')
  const server=normalizeHost(raw)
  if(server===null)throw Error('请输入电脑扫码页上的局域网地址')
  try{localStorage.setItem(SERVER,server)}
  catch{throw Error('暂时无法保存联机地址')}
  return server
}
export const decodeBytes=b64=>new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)))
export function handsetLink(bridge=device,server=address(),store=globalThis.localStorage){
  if(!bridge)return {}
  const fixed=String(bridge.serverOrigin?.()||'')
  if(fixed)server=fixed
  if(!server)return {canConnect:false}
  const pending=new Map()
  let serial=Math.floor(Math.random()*5000000)
  const prefix='app.'+server+'.'
  globalThis.portReply=(id,status,bytes)=>{
    const q=pending.get(id)
    if(!q)return
    q.clear()
    if(!status){q.reject(Error('暂时无法连接同服'));return}
    q.resolve({ok:status>=200&&status<300,status,json:async()=>JSON.parse(decodeBytes(bytes))})
  }
  return {
    canConnect:true,maxFailures:4,autoGuest:!!fixed,
    storage:{
      getItem:k=>store.getItem(prefix+k),setItem:(k,v)=>store.setItem(prefix+k,v),
      removeItem:k=>store.removeItem(prefix+k)
    },
    fetcher:(path,{headers,body,signal})=>new Promise((resolve,reject)=>{
      const id=++serial
      const clear=()=>{signal.removeEventListener('abort',abort);pending.delete(id)}
      const abort=()=>{clear();reject(Error('请求已停止'))}
      if(signal.aborted)return abort()
      pending.set(id,{resolve,reject,clear})
      signal.addEventListener('abort',abort,{once:true})
      try{bridge.query(id,server,path,headers.Authorization||'',body||'')}
      catch(error){clear();reject(error)}
    })
  }
}
