import {RUNS,available,daily,setup,bounty,awards,medals} from './book.js'
import {WatchRun,rewind,maxTick} from './run.js'
import {award} from '../world.js'

export const freshWatch=()=>({
  records:RUNS.map(()=>({mark:0,kills:0,chain:0,time:0})),
  autoCast:false,day:-1,route:0,delivered:false,wins:0,focus:0,pilot:0,active:null
})
const valid=(x,n,min=0)=>Number.isSafeInteger(x)&&x>=min&&x<=n
const need=ok=>{if(!ok)throw Error('巡夜记录不完整')}
function readRun(data,s){
  const {id,pilot,dragon,max,pct,tick,log}=data
  need(valid(id,RUNS.length-1)&&available(s,id)&&valid(pilot,s.heroes.length-1)&&s.heroes[pilot]>0)
  need(dragon===-1||s.stage>=5&&valid(dragon,2)&&s.dragons[dragon])
  const top=setup(s,id,pilot)
  need(valid(max,top.max,115)&&valid(pct,top.pct,100)&&valid(tick,RUNS[id].limit*30-1))
  need(Array.isArray(log)&&log.length<=2*maxTick+64)
  let last=0,repeat=0
  const keys=log.map(k=>{
    need(Array.isArray(k)&&k.length===4)
    const [t,op,x,y]=k
    need(valid(t,tick,last)&&valid(op,3)&&valid(x,100,-100)&&valid(y,100,-100))
    need(op===0||y===0&&(op===3?valid(x,5):x===0))
    repeat=t===last?repeat+1:1;last=t;need(repeat<=16)
    return k.slice()
  })
  return {id,pilot,dragon,max,pct,tick,log:keys}
}
export function readWatch(raw,s){
  if(raw===undefined)return freshWatch()
  const w=freshWatch(),view={...s,watch:w}
  need(raw&&Array.isArray(raw.records)&&raw.records.length===RUNS.length)
  for(const m of RUNS){
    const r=raw.records[m.id]
    need(r&&[0,1,3,5,7].includes(r.mark)&&valid(r.kills,1500)&&valid(r.chain,r.kills)&&valid(r.time,m.limit*30))
    need(r.mark?available(view,m.id)&&r.kills&&r.time>=m.arrival*30:!r.time&&!r.kills&&!r.chain)
    need(!(r.mark&4)||r.kills>=m.quota)
    w.records[m.id]={mark:r.mark,kills:r.kills,chain:r.chain,time:r.time}
  }
  const {day,route,delivered,wins,pilot,focus}=raw
  need(valid(day,s.today.day,-1)&&valid(route,RUNS.length-1)&&typeof delivered==='boolean'&&(!delivered||day>=0&&w.records[route].mark))
  need(valid(wins,1e9,w.records.filter(r=>r.mark).length)&&valid(focus,RUNS.length-1))
  need(valid(pilot,s.heroes.length-1)&&s.heroes[pilot]>0)
  Object.assign(w,{day,route,delivered,wins,focus,pilot})
  if(raw.autoCast!==undefined)need(typeof raw.autoCast==='boolean')
  w.autoCast=raw.autoCast??false
  if(raw.active!==null)w.active=readRun(raw.active,view)
  return w
}
function rotate(s){
  const w=s.watch
  if(w.day!==s.today.day){
    w.route=daily(s);w.day=s.today.day;w.delivered=false
  }
}
export function startWatch(s,id,pilot){
  const w=s.watch
  if(!available(s,id)||!s.heroes[pilot])return null
  if(w.active)return w.active.id===id&&w.active.pilot===pilot?rewind(w.active):null
  rotate(s)
  const b=new WatchRun(setup(s,id,pilot))
  w.focus=id;w.pilot=pilot;w.active=b.save()
  return b
}
export function remember(s,b){
  if(!b||b.finished||s.watch.active?.id!==b.m.id||!['active','choose'].includes(b.stage))return false
  s.watch.active=b.save()
  return true
}
export function settleWatch(s,b){
  const w=s.watch
  if(!b||b.finished||!['won','lost'].includes(b.stage)||w.active?.id!==b.m.id)return
  b.finished=true;w.active=null
  const m=b.m,r=w.records[m.id],earned=b.stars&~r.mark,items={}
  const add=loot=>{for(const [k,n] of Object.entries(loot))items[k]=(items[k]||0)+n}
  rotate(s)
  const contract=!!(b.stars&&w.route===m.id&&!w.delivered)
  const record=!!(b.stars&&(!r.time||b.tick<r.time))
  if(b.stars){
    w.wins++;r.mark|=b.stars
    r.kills=Math.max(r.kills,b.kills);r.chain=Math.max(r.chain,b.record)
    if(record)r.time=b.tick
    for(let i=0;i<3;i++)if(earned&(1<<i))add(awards(m,i))
    if(contract){add(bounty(m.id));w.delivered=true}
    award(s,items)
  }
  return {items,earned,record,contract,total:medals(w),next:b.stars&&available(s,m.id+1)}
}
