import {markMilestone,markPreview} from './chronicle.js'
import {dayOf,DAY,award} from './world.js'
export const targets={taps:'手动采集',trained:'训练士兵',wins:'赢得战斗',kills:'击败魔物',raids:'讨伐首领',trips:'完成远航',tower:'通过塔层',rush:'护送矿车',duels:'参与竞技'}
export const milestones=[1,2,3]
export const festivalLoot=[{gem:100,ore:18},{ticket:3,star:12},{gem:240,book:10,scale:32}]
export function loadSchedule(raw){
  if(raw?.schema!==1||!Array.isArray(raw.calendar))return []
  const seen=new Set()
  return raw.calendar.flatMap(r=>{
    if(!Array.isArray(r)||r.length<7)return []
    const [date,name,pic,key,goal,title,detail]=r
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||seen.has(date)||!Object.hasOwn(targets,key)||!Number.isInteger(goal)||goal<1||goal>1e6||!/^\w{1,20}$/.test(pic)||![name,title,detail].every(v=>typeof v==='string'&&v.length<=150))return []
    const dateNum=Date.parse(date+'T00:00:00+08:00')
    if(!Number.isFinite(dateNum)||new Date(dateNum+8*3600_000).toISOString().slice(0,10)!==date)return []
    seen.add(date)
    return [{date,name,pic,key,goal,title,detail,start:dayOf(dateNum),id:date}]
  }).sort((a,b)=>a.start-b.start)
}
export const calendar=loadSchedule(globalThis.ISLAND_OPS)
export function activeEvent(day,list=calendar){
  const i=list.findLastIndex(e=>e.start<=day)
  if(i>=0&&(list[i+1]||day<list[i].start+17))return {...list[i],end:list[i+1]?.start??list[i].start+17}
  const start=day-(day+3)%7
  return {id:'week-'+start,start,end:start+7,key:'wins',goal:6,name:'每周远征',title:'每周远征',pic:'shield',detail:'战斗胜利，获取远征补给。'}
}
export function ensureEvent(s){
  const e=activeEvent(s.today.day)
  if(s.event.id!==e.id)s.event={id:e.id,score:0,claims:[]}
  return e
}
export function advanceEvent(s,key,n=1){
  const e=ensureEvent(s)
  if(e.key===key)s.event.score+=n
}
export function eventKey(e,i){
  const major=/^\d{4}-(01|03|06|08|10|12)-01$/.test(e.id)||e.id==='2026-12-26'
  return i===2&&major?'festival':'event'
}
export function festivalPrize(s,e,i){
  return {...festivalLoot[i],...markPreview(s,eventKey(e,i))}
}
export function claimEvent(s,i){
  const e=ensureEvent(s)
  if(!milestones[i]||s.event.score<e.goal*milestones[i]||s.event.claims.includes(i))return
  s.event.claims.push(i)
  if(i===2&&!s.badges.includes(e.id))s.badges.push(e.id)
  return {...award(s,festivalLoot[i]),...markMilestone(s,eventKey(e,i))}
}
export const dateString=day=>new Date(day*DAY).toISOString().slice(5,10).replace('-','月')+'日'
