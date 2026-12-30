import { ITEMS } from '../content.js'
import { creditMarks,markNames } from '../chronicle.js'
import { lineup } from '../world.js'
import { validateSquad } from '../modes.js'

// 浏览器的联机身份独立于导出的单机存档。请求意外中断时，只能沿用相同 rid 查回结果。
const AUTH_KEY = 'skyward.online.1'
const PENDING_KEY = 'skyward.online.pending.1.'
const UNKNOWN = '暂时联系不上同服，单机进度仍会保存。'
const EXPIRED = '当前联机身份已失效，可以重新进入体验服。'
const unconfirmed = error => !error.status || error.status === 408 || error.status >= 500
const OFFLINE='网络已断开，恢复后将自动同步。单机进度仍会保存。'
const POLL_MS=13000
export const retryDelay=(failures,random=Math.random)=>failures<=0?POLL_MS:Math.min(45000,Math.round(1500*2**Math.min(5,failures-1)*(.9+.2*random())))
const problem = (message,status=0) => Object.assign(new Error(message),{status})
const realBrowser = () => /^https?:$/.test(globalThis.location?.protocol)
const read = (storage,key) => {try{return storage?.getItem(key)}catch{return null}}
const write = (storage,key,v) => {
  if(!storage)return false
  try{if(v==null)storage.removeItem(key);else storage.setItem(key,v);return true}catch{return false}
}
function requestId(){
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
}
function usableStorage(){
  try{return globalThis.localStorage}catch{return null}
}
export function publicSquad(world){
  return validateSquad(lineup(world))
}

// 固定服首登使用公共初始队伍。点击「同步资料」以前不传本机昵称或头像。
function visitor(){
  return {name:'旅人'+requestId().slice(0,6),avatar:0,team:[0],army:[3,2,0,0,0,0],formation:0,dragon:-1}
}

export function acceptMail(ctx,me,result){
  const {ids,items}=result
  if(!Array.isArray(ids)||!ids.length||!items||typeof items!=='object'||!Object.keys(items).length)return false
  const entries=Object.entries(items)
  if(!entries.every(([key,n])=>(Object.hasOwn(ITEMS,key)||Object.hasOwn(markNames,key))&&Number.isSafeInteger(n)&&n>=0))throw problem('邮件物品与当前版本不兼容。',422)
  if(!ids.every(id=>Number.isSafeInteger(id)&&id>0))throw problem('邮件编号无效。',422)
  const world=ctx.state()
  world.receipts ||= []
  const keys=ids.map(id=>(me.realm||me.id)+'-'+id)
  if(keys.some(key=>world.receipts.includes(key)))return false
  world.receipts=[...world.receipts,...keys].slice(-512)
  creditMarks(world,items)
  const inventory=Object.fromEntries(entries.filter(([key])=>Object.hasOwn(ITEMS,key)))
  ctx.award(ids.length>1?'领取 '+ids.length+' 封邮件':'收到邮件奖励',inventory,items)
  return true
}

export function createLink({onChange=()=>{}, getWorld, canConnect=realBrowser(), storage=usableStorage(), fetcher=globalThis.fetch,timeout=8500,env=globalThis,maxFailures=Infinity,autoGuest=false}){
  let token=read(storage,AUTH_KEY)||''
  let mayStartGuest=autoGuest&&!token
  let running=false, timer, active, revision=0
  let saved=null
  let signature=''
  let status=canConnect?'idle':'file'
  let error=''
  let pending=null
  let durable=true
  let busy=''
  let failures=0
  const disconnected=()=>env.navigator?.onLine===false
  const sleeping=()=>env.document?.hidden===true
  const changed=()=>onChange()
  const hold=()=>failures>=maxFailures
  const cancelTimer=()=>{if(timer!==undefined)env.clearTimeout(timer);timer=undefined}
  // 一个请求完成后才计时。退出后台、网络恢复或手动操作可以打断等待。
  function schedule(){
    cancelTimer()
    if(!running||(!token&&!mayStartGuest)||busy||active||hold()||sleeping()||disconnected()||['expired','incompatible'].includes(status))return
    timer=env.setTimeout(token?poll:connect,retryDelay(failures))
  }
  const online=()=>status==='online'&&saved!==null
  const update = state=>{
    if(!state?.me||!Number.isSafeInteger(state.me.id)||!state.me.daily||!Array.isArray(state.players)||!Array.isArray(state.guilds)||!Array.isArray(state.mail)||!state.channels)throw problem('联机数据与当前版本不兼容。',422)
    const next=JSON.stringify({...state,now:0})
    const different=next!==signature||!online()||failures>0
    failures=0
    saved=state
    if(Number.isSafeInteger(state.me.attackWins)&&state.me.attackWins>=0)getWorld().chronicle.wins=state.me.attackWins
    signature=next
    status=disconnected()?'offline':'online'
    error=disconnected()?OFFLINE:''
    if(!pending){
      try{
        const raw=JSON.parse(read(storage,PENDING_KEY+(state.me.realm||0)+'.'+state.me.id)||'null')
        if(raw?.rid&&raw.type&&typeof raw.rid==='string'&&typeof raw.type==='string')pending=raw
      }catch{/* 仅读取结构完整的重试记录 */}
    }
    return different
  }
  const fetchJson=async(path,body,session=false)=>{
    const controller=new AbortController(), watchdog=setTimeout(()=>controller.abort(),timeout)
    active=controller
    const headers={Accept:'application/json'}
    if(!session&&token)headers.Authorization='Bearer '+token
    if(body)headers['Content-Type']='application/json'
    let response,data
    try{
      response=await fetcher('/api/'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal})
      data=await response.json().catch(()=>{
        // 写入可能已在服务端完成，响应体截断时要保留原有操作号。
        if(response.ok&&path==='action')throw problem(UNKNOWN)
        return null
      })
    }catch{throw problem(UNKNOWN)}
    finally{clearTimeout(watchdog);if(active===controller)active=null}
    if(response.status===401)throw problem(EXPIRED,401)
    if(response.status===404&&!data?.code)throw problem('此地址没有启用联机服务，请从游戏服务器进入。',404)
    if(!response.ok)throw problem(typeof data?.error==='string'?data.error:'请求未完成，请稍后重试。',response.status)
    if(path==='action'&&!data?.state?.me)throw problem(UNKNOWN)
    if(!data||typeof data!=='object')throw problem('此地址没有启用联机服务，请从游戏服务器进入。',422)
    return data
  }
  function watchError(e,passive=false){
    if(e?.status===401){status='expired';error=EXPIRED;return}
    if([404,422].includes(e?.status)){status='incompatible';error=e.message;return}
    failures=Math.min(8,failures+1)
    if(disconnected()){status='offline';error=OFFLINE;return}
    // 偶发慢包不移除已打开的公会与竞技页面。第二次失败才切换至恢复页。
    if(passive&&online()&&failures===1){error='网络波动，正在核对同服状态。';return}
    status=hold()?'paused':'lost'
    error=hold()?(autoGuest?'已暂停重连，请稍后重试。':'已暂停重连。请确认电脑联机服务已开启，并核对扫码页上的地址。'):e.message||UNKNOWN
  }
  async function connect(renew=false){
    if(!canConnect||busy)return false
    if(disconnected()){
      error=token?OFFLINE:'当前处于离线状态，联网后可进入同服。'
      if((token||autoGuest)&&status!=='expired')status='offline'
      changed();return false
    }
    cancelTimer()
    if(hold())failures=0
    // 正在读取定时状态时允许玩家的明确操作取得优先权。
    const job=++revision
    active?.abort()
    busy='connect'
    changed()
    try{
      let data
      if(renew||!token){
        const health=await fetchJson('health',null,true)
        if(health?.protocol!==1||!health.ok)throw problem('此地址不支持当前联机版本。',422)
        if(job!==revision)return false
        if(disconnected()||sleeping())return false
        // 创建身份没有幂等令牌。发出后若回包丢失，等待玩家明确重新进入，避免循环建号。
        mayStartGuest=false
        data=await fetchJson('session',{squad:autoGuest?visitor():publicSquad(getWorld())},true)
        if(job!==revision)return false
        if(!data?.token||typeof data.token!=='string')throw problem(UNKNOWN)
        token=data.token
        pending=null
        durable=write(storage,AUTH_KEY,token)
      }else data=await fetchJson('state')
      if(job!==revision)return false
      update(data.state)
      return true
    }catch(e){
      if(job===revision)watchError(e)
      return false
    }finally{
      if(job===revision){busy='';schedule();changed()}
    }
  }
  async function poll(){
    cancelTimer()
    if(!canConnect||!token||busy||active||['expired','incompatible'].includes(status)||sleeping()||disconnected())return
    const job=++revision
    try{
      const {state}=await fetchJson('state')
      if(job===revision&&update(state))changed()
    }catch(e){
      if(job!==revision)return
      const was=status,prior=error
      watchError(e,true)
      if(status!==was||prior!==error)changed()
    }finally{
      if(job===revision)schedule()
    }
  }
  function keep(data){
    pending=data
    if(saved?.me)write(storage,PENDING_KEY+(saved.me.realm||0)+'.'+saved.me.id,data?JSON.stringify(data):null)
  }
  async function send(type,fields={},resume=false){
    if(disconnected())throw problem(OFFLINE,400)
    if(!online())throw problem('请先连接同服。',400)
    if(busy)throw problem('正在处理上一条命令。',409)
    if(pending&&!resume)throw problem('请先取回上次操作结果。',409)
    const body=resume?pending:{...fields,type,rid:requestId()}
    if(!body)throw problem('上次操作已处理。',409)
    if(autoGuest&&!resume&&type!=='profile'&&body.squad){
      body.squad={...body.squad,name:saved.me.name,avatar:saved.me.avatar}
    }
    cancelTimer()
    const job=++revision
    active?.abort()
    busy=body.type
    keep(body)
    changed()
    try{
      // 不确定的请求只重发完全相同的内容。服务端以玩家和 rid 共同去重。
      let data
      try{data=await fetchJson('action',body)}
      catch(e){
        if(!unconfirmed(e)||job!==revision||disconnected()||sleeping())throw e
        data=await fetchJson('action',body)
      }
      if(job!==revision)throw problem(UNKNOWN)
      try{update(data.state)}catch{throw problem(UNKNOWN)}
      return {body,result:data.result||{},repeated:!!data.repeated}
    }catch(e){
      if(job===revision){
        if(e.status===401||unconfirmed(e))watchError(e)
        else keep(null)
      }
      throw e
    }finally{
      if(job===revision){busy='';schedule();changed()}
    }
  }
  function acknowledge(rid){
    if(pending?.rid===rid){keep(null);changed()}
  }
  function suspend(){
    cancelTimer()
    // 只取消后台读取。写请求仍由同一操作号完成或留下待确认记录。
    if(!busy&&active){revision++;active.abort();active=null}
  }
  function offline(){
    suspend()
    if((token||mayStartGuest)&&status!=='expired'&&status!=='incompatible'){
      status='offline';error=OFFLINE;changed()
    }
  }
  function resume(){
    if(!running)return
    if(sleeping()){suspend();return}
    if(disconnected()){offline();return}
    if(token)poll()
    else if(mayStartGuest&&status!=='incompatible')connect()
  }
  function restore(e){if(e.persisted)resume()}
  function start(){
    if(running||!canConnect)return
    running=true
    env.document?.addEventListener('visibilitychange',resume)
    env.addEventListener?.('online',resume)
    env.addEventListener?.('offline',offline)
    env.addEventListener?.('pageshow',restore)
    env.addEventListener?.('pagehide',suspend)
    if((token||mayStartGuest)&&!sleeping())connect()
  }
  function stop(){
    running=false
    revision++
    active?.abort()
    active=null
    busy=''
    cancelTimer()
    env.document?.removeEventListener('visibilitychange',resume)
    env.removeEventListener?.('online',resume)
    env.removeEventListener?.('offline',offline)
    env.removeEventListener?.('pageshow',restore)
    env.removeEventListener?.('pagehide',suspend)
  }
  return {start,stop,poll,send,connect,acknowledge,autoGuest,
    get recovering(){return token!==''&&failures>0&&online()},
    get state(){return saved},get status(){return status},get online(){return online()},
    get error(){return error},get busy(){return busy},get pending(){return pending},get durable(){return durable}
  }
}
