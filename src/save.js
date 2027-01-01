import {BASE_FIRE,readHarbor} from './harbor/progress.js'
import {readVoyage} from './voyage/chart.js'
import {readWatch} from './watch/progress.js'
import {readRampart} from './rampart/progress.js'
import {readHunt} from './hunt/progress.js'
import {readRace} from './race/progress.js'
import {readSky} from './sky/chart.js'
import {readBond} from './dragon-bond.js'
import {loadRift} from './rifts.js'
import {restoreChronicle} from './chronicle.js'
import {createWorld,teamCap,slots,dayOf} from './world.js'
import {ITEMS,PACKS,HEROES} from './content.js'

export const SAVE_KEY='skyward.fight.1'
export const cleanName=x=>typeof x==='string'?Array.from(x.replace(/[^\p{L}\p{N}· _-]/gu,'').trim()).slice(0,10).join(''):''
const validInt=(n,max=1e13,min=0)=>Number.isSafeInteger(n)&&n>=min&&n<=max
const array=(a,len,max)=>Array.isArray(a)&&a.length===len&&a.every(n=>validInt(n,max))
const list=(a,length,max)=>Array.isArray(a)&&a.length<=length&&a.every(n=>validInt(n,max))&&new Set(a).size===a.length
const obj=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)
const need=x=>{if(!x)throw Error('存档不完整或版本不兼容')}
function wallet(o,all=false){
  need(obj(o)&&Object.entries(o).every(([k,n])=>Object.hasOwn(ITEMS,k)&&validInt(n)))
  if(all)need(Object.keys(ITEMS).every(k=>validInt(o[k])))
  return {...o}
}
function roster(raw,s){
  need(obj(raw)&&list(raw.team,slots(s),HEROES.length-1)&&raw.team.length>0&&raw.team.every(i=>s.heroes[i]>0))
  need(array(raw.army,6,36)&&raw.army.reduce((a,b)=>a+b,0)<=teamCap(s))
  need(validInt(raw.formation,2)&&validInt(raw.dragon,2)&&s.dragons[raw.dragon])
  return {team:[...raw.team],army:[...raw.army],formation:raw.formation,dragon:raw.dragon}
}
export function decodeSave(str,now=Date.now()){
  need(typeof str==='string'&&str.length<=1_000_000)
  const r=JSON.parse(str)
  need(obj(r)&&r.version===1&&cleanName(r.name))
  const s=createWorld(now)
  s.name=cleanName(r.name)
  for(const [key,v] of Object.entries(s)){
    if(typeof v==='number'){
      need(validInt(r[key],1e15))
      s[key]=r[key]
    }
  }
  need(validInt(s.keep,200,1)&&s.avatar<=8&&s.stage<=100000&&s.tower<=100000&&s.vipClaim<=10)
  need(s.created<=s.clock&&s.lastAuto<=s.clock&&s.clock<=now+86400000)
  s.bag=wallet({elixir:0,firepot:BASE_FIRE,...r.bag},true)
  s.harbor=readHarbor(r.harbor)
  s.chronicle=restoreChronicle(r.chronicle,s.stage)
  for(const [k,max] of Object.entries({heroes:999,stars:10,trained:600,gear:300,tech:100,dragons:999,codex:1e12})){
    need(array(r[k],s[k].length,max));s[k]=r[k]
  }
  need(s.heroes[0]&&s.heroes[s.avatar]&&s.dragons[0])
  Object.assign(s,roster(r,s))
  s.bond=readBond(r.bond,s)
  s.sky=readSky(r.sky,s)
  need(Array.isArray(r.presets)&&r.presets.length===3)
  s.presets=r.presets.map(p=>p?roster(p,s):null)
  need(obj(r.stats)&&obj(r.today)&&r.today.day===dayOf(s.clock))
  for (const k of ['taps','trained','kills','wins','duels','raids','trips','rush','battles','points','solo','sweeps','tower','stage']){
    if(validInt(r.stats[k]))s.stats[k]=r.stats[k]
    if(validInt(r.today[k]))s.today[k]=r.today[k]
  }
  for(const k of ['watch','burns','fusions','tea'])if(validInt(r.today[k],10000))s.today[k]=r.today[k]
  need(list(r.today.claims,6,5)&&list(r.questClaim,16,15))
  s.today.day=r.today.day
  loadRift(s,r.rift)
  s.race=readRace(r.race,s)
  s.hunt=readHunt(r.hunt,s)
  s.rampart=readRampart(r.rampart,s)
  s.watch=readWatch(r.watch,s)
  s.today.claims=r.today.claims;s.questClaim=r.questClaim
  for(const k of ['chest','login','free'])s.today[k]=!!r.today[k]
  need(Array.isArray(r.purchased)&&r.purchased.length<=PACKS.length&&obj(r.bundles))
  s.purchased=PACKS.filter(p=>r.purchased.includes(p.id)&&p.once).map(p=>p.id)
  s.auto=!!r.auto&&s.purchased.includes('auto')
  for(const p of PACKS)if(validInt(r.bundles[p.id]))s.bundles[p.id]=r.bundles[p.id]
  need(Array.isArray(r.purchases)&&r.purchases.length<=40)
  s.purchases=r.purchases.map(x=>{
    need(obj(x)&&PACKS.some(p=>p.id===x.id)&&validInt(x.at))
    return {id:x.id,at:x.at,items:wallet(x.items),hero:!!x.hero}
  })
  need(obj(r.settings))
  for(const k of ['music','sound'])if(typeof r.settings[k]==='number'&&r.settings[k]>=0&&r.settings[k]<=1)s.settings[k]=r.settings[k]
  for(const k of ['muted','lowMotion','autoSkill','chain'])s.settings[k]=!!r.settings[k]
  if([1,2,3].includes(r.settings.speed))s.settings.speed=r.settings.speed
  need(obj(r.arena))
  for(const k of ['rank','wins','defeats','refresh'])if(validInt(r.arena[k]))s.arena[k]=r.arena[k]
  s.arena.history=(Array.isArray(r.arena.history)?r.arena.history:[]).slice(0,20)
    .filter(z=>obj(z)&&cleanName(z.name)&&validInt(z.at)).map(z=>({name:cleanName(z.name),win:!!z.win,at:z.at,source:['practice','share','online'].includes(z.source)?z.source:'practice'}))
  s.records=(Array.isArray(r.records)?r.records:[]).slice(0,20)
    .filter(z=>obj(z)&&validInt(z.n)&&validInt(z.at)&&validInt(z.kills)&&validInt(z.dmg,1e15)&&validInt(z.time,600)&&['story','tower','raid','rush','travel','arena','rift'].includes(z.mode))
    .map(({mode,n,at,kills,dmg,time,win})=>({mode,n,at,kills,dmg,time,win:!!win}))
  if(r.travel)s.travel=readVoyage(r.travel,s)
  if(obj(r.event)){
    const {id,score,claims}=r.event
    if(typeof id==='string'&&/^[a-z0-9-]{1,40}$/i.test(id)&&validInt(score)&&list(claims,10,9))s.event={id,score,claims}
  }
  if(Array.isArray(r.badges))s.badges=r.badges.filter(x=>typeof x==='string'&&/^[a-z0-9-]{1,40}$/i.test(x)).slice(0,1000)
  if(Array.isArray(r.receipts))s.receipts=r.receipts.filter(x=>typeof x==='string'&&/^\d{1,16}-\d{1,16}$/.test(x)).slice(-512)
  return s
}
// 某些浏览器在私密窗口重新加载 file: 页面时会丢弃 localStorage。
// 同一份存档有多个有效镜像时，选时钟最新的，时间相同优先主存档。
// 用户主动读取了另一个存档时，不用旧页签覆盖新角色。
export function readSave(store,now=Date.now(),mirror,reloadCopy){
  let damaged=false,best=null
  for(const [source,key] of [[store,SAVE_KEY],[mirror,SAVE_KEY],[reloadCopy,SAVE_KEY],[store,SAVE_KEY+'.backup']]){
    if(!source||best&&key!==SAVE_KEY)continue
    try{
      const raw=source.getItem(key)
      if(!raw)continue
      const state=decodeSave(raw,now)
      if(best&&(best.state.created!==state.created||best.state.clock>=state.clock))continue
      best={state,restored:damaged,fromTab:source!==store,corrupt:false}
    }catch{damaged=true}
  }
  return best||{state:createWorld(now),corrupt:damaged,restored:false}
}
// 仅用于离线文件刷新。浏览器历史项不携带联机身份，不改变 URL，也不创建新历史项。
export function fileResume(history,refreshing){
  let last=-Infinity
  return {
    getItem(key){return refreshing?history.state?.[key]:null},
    snapshot(s,force=false){
      const t=Date.now()
      if(!force&&t-last<1100)return
      try{
        history.replaceState({...history.state,[SAVE_KEY]:JSON.stringify(s)},'')
        last=t
      }catch{/* 有些文件查看器禁用历史记录，主存档与页签仍可用 */}
    }
  }
}
export function saveTo(store,s,backup=false,mirror){
  try{
    const json=JSON.stringify(s)
    // 镜像失败不应阻止主存档，反过来只写入了镜像也要提示导出。
    try{mirror?.setItem(SAVE_KEY,json)}catch{/* 页签存储可能受限 */}
    if(backup){
      const old=store.getItem(SAVE_KEY)
      if(old){
        try{decodeSave(old,s.clock);store.setItem(SAVE_KEY+'.backup',old)}catch{/* 不能把损坏记录覆盖到备份 */}
      }
    }
    store.setItem(SAVE_KEY,json)
    return true
  }catch{return false}
}
