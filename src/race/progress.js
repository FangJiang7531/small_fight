import {Race,course,canRace,compare,gradeOf} from './course.js'
import {exportRun,openRun,sameCourse} from './replay.js'
import {weeklyKey} from '../rifts.js'

// 常驻和周赛分别保存。好友录影只留在当前界面，不写入个人存档。
export function freshRace(day){
  return {week:weeklyKey(day),records:['','','',''],latest:'',medals:[0,0,0,0],pilot:0,trail:0,races:0,crowns:0}
}
export const routeFor=(s,id)=>course(id,id===3?s.race.week:0)
export function syncRace(s){
  const w=weeklyKey(s.today.day)
  if(s.race.week>=w)return
  s.race.week=w;s.race.records[3]='';s.race.latest='';s.race.medals[3]=0
}
export const trailNames=['流云','麦风','极光','花吹雪','夜航星']
export const hasTrail=(r,id)=>id===0||id===4&&r.crowns>0||id>0&&id<4&&r.medals[id-1]>=2
export function setTrail(s,id){
  if(!Number.isInteger(id)||!hasTrail(s.race,id))return false
  s.race.trail=id
  return true
}
export function readRace(raw,s){
  const base=freshRace(s.today.day)
  if(raw===undefined)return base
  const int=(n,max=1e8)=>Number.isSafeInteger(n)&&n>=0&&n<=max
  const four=a=>Array.isArray(a)&&a.length===4
  const need=ok=>{if(!ok)throw Error('竞速记录不完整')}
  need(four(raw?.records)&&four(raw?.medals)&&int(raw.week,base.week)&&int(raw.pilot,2)&&s.dragons[raw.pilot])
  need(int(raw.trail,4)&&int(raw.races)&&int(raw.crowns,raw.races)&&hasTrail(raw,raw.trail))
  need(raw.races>=raw.records.filter(Boolean).length)
  for(const [id,code] of raw.records.entries()){
    const medal=raw.medals[id]
    need(int(medal,3))
    if(code===''){need(!medal);continue}
    const best=openRun(code)
    need(canRace(s,id)&&s.dragons[best.pilot]&&sameCourse(best,course(id,id===3?raw.week:0))&&medal>=gradeOf(best))
    if(id===3&&medal===3)need(raw.crowns>0)
    if(id===3&&base.week!==raw.week)continue
    base.records[id]=code;base.medals[id]=medal
  }
  if(raw.latest!==undefined&&raw.latest!==''){
    const newest=openRun(raw.latest)
    need(!!raw.records[3]&&s.dragons[newest.pilot]&&sameCourse(newest,course(3,raw.week))&&raw.medals[3]>=gradeOf(newest))
    if(raw.week===base.week)base.latest=raw.latest
  }
  return {...base,trail:raw.trail,races:raw.races,crowns:raw.crowns,pilot:raw.pilot}
}
export function startRace(s,id,pilot=s.race.pilot){
  if(!canRace(s,id)||!Number.isInteger(pilot)||!s.dragons[pilot]||pilot<0||pilot>2)return
  s.race.pilot=pilot
  return new Race(routeFor(s,id),pilot)
}
export function medalLoot(id,rank){
  const tier=[1,2,3,2][id]
  if(rank===1)return {ore:40*tier,scale:16*tier}
  if(rank===2)return {book:8*tier,star:30*tier}
  if(rank===3)return {gem:130*tier,elixir:8*tier}
  return {}
}
export function finishRace(s,f){
  if(!(f instanceof Race)||!f.finished||f.ghost||f.settled||!s.dragons[f.pilot]||!canRace(s,f.route.id))return
  f.settled=true
  const r=s.race,id=f.route.id,rank=gradeOf(f)
  if(!sameCourse(f,routeFor(s,id)))return {expired:true,rank,items:{}}
  const previous=r.records[id]?openRun(r.records[id]):null
  const record=!previous||compare(f,previous)<0
  if(record)r.records[id]=exportRun(f)
  if(id===3)r.latest=exportRun(f)
  const old=r.medals[id],items={}
  for(let k=old+1;k<=rank;k++){
    for(const [name,n] of Object.entries(medalLoot(id,k))){
      items[name]=(items[name]||0)+n
      s.bag[name]+=n
    }
  }
  r.races++
  const unlock=old<(id===3?3:2)&&rank>=(id===3?3:2)&&!hasTrail(r,id+1)
  if(id===3&&rank===3&&old<3)r.crowns++
  r.medals[id]=Math.max(old,rank)
  if(unlock)r.trail=id+1
  return {rank,old,record,items,previous:previous?.tick||0,unlock:unlock?trailNames[id+1]:''}
}
