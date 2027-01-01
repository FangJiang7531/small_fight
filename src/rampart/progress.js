import {MISSIONS,QUARTERS,DECREES,COST,STRENGTH,startFunds,medals,canPlay,emblemReward} from './book.js'
import {Siege,roster,waveBonus} from './battle.js'
import {copyLedger} from './ledger.js'
import {award} from '../world.js'

export const freshRampart=()=>({marks:MISSIONS.map(()=>0),best:MISSIONS.map(()=>0),wins:0,doctrine:0,active:null,pace:1,auto:true,focus:0})
const num=(x,n=1e9)=>Number.isInteger(x)&&x>=0&&x<=n
const valid=(value)=>{if(!value)throw Error('云港防线记录无效')}
export function readRampart(raw,s){
  const r=freshRampart()
  if(raw===undefined)return r
  const same=a=>Array.isArray(a)&&a.length===MISSIONS.length
  valid(raw&&same(raw.marks)&&same(raw.best))
  const world={...s,rampart:r}
  for(const m of MISSIONS){
    const i=m.id,v=raw.marks[i],life=raw.best[i]
    valid([0,1,3,5,7].includes(v)&&num(life,STRENGTH)&&!!v===!!life)
    valid(!v||canPlay(world,i)&&!!(v&2)===(life===STRENGTH))
    r.marks[i]=v;r.best[i]=life
  }
  const stars=medals(r)
  valid(num(raw.wins)&&raw.wins>=r.marks.filter(Boolean).length)
  valid(num(raw.doctrine,DECREES.length-1)&&DECREES[raw.doctrine][2]<=stars)
  valid(num(raw.focus,MISSIONS.length-1)&&[1,2,3].includes(raw.pace)&&typeof raw.auto==='boolean')
  const {wins,doctrine,pace,auto,focus}=raw
  Object.assign(r,{wins,doctrine,pace,auto,focus})
  if(raw.active===null)return r
  const cp=raw.active
  valid(cp&&canPlay(world,cp.id)&&cp.stars===stars&&cp.doctrine===doctrine)
  const m=MISSIONS[cp.id]
  valid(num(cp.wave,m.waves-1)&&num(cp.lives,STRENGTH)&&cp.lives&&num(cp.kills)&&num(cp.funds))
  valid(Array.isArray(cp.towers)&&cp.towers.length===QUARTERS[m.zone].pads.length)
  let cost=0
  const towers=cp.towers.map(t=>{
    if(t===null)return null
    valid(t&&num(t.kind,3)&&num(t.priority,2)&&num(t.level,3)&&t.level&&(t.level===3?num(t.path,1):t.path===-1))
    const {kind,priority,level,path}=t
    cost+=COST(t)
    return {kind,priority,level,path}
  })
  let amount=startFunds(m,stars,doctrine),seen=0,heavy=0
  for(let w=0;w<cp.wave;w++){
    const list=roster(m,w)
    amount+=waveBonus(m)+list.reduce((n,e)=>n+e.bounty,0);seen+=list.length
    heavy+=list.filter(e=>e.weight===3).length
  }
  const leaks=seen-cp.kills
  const heavyLeaks=STRENGTH-cp.lives-leaks*2
  valid((cost||cp.funds>=60)&&cp.funds+cost<=amount-leaks*4&&leaks>=0)
  valid(heavyLeaks>=0&&heavyLeaks<=Math.min(leaks,heavy)&&leaks-heavyLeaks<=seen-heavy)
  r.active={id:m.id,wave:cp.wave,stars,doctrine,lives:cp.lives,kills:cp.kills,funds:cp.funds,towers,ledger:copyLedger(cp.ledger,cp.wave,towers.length)}
  return r
}
export function enterRampart(s,id){
  const r=s.rampart
  if(!canPlay(s,id)||r.active&&r.active.id!==id)return
  const run=new Siege(id,medals(r),r.doctrine,r.active)
  r.focus=id;r.active=run.snapshot()
  return run
}
// 只在布阵与波次完成时更新断点。中途关闭可重打该波，不重复获得局内军令。
export function checkpoint(s,b){
  if(!(b instanceof Siege)||b.phase!=='deploy'||s.rampart.active?.id!==b.m.id)return false
  s.rampart.active=b.snapshot()
  return true
}
export function settleRampart(s,b){
  if(!(b instanceof Siege)||b.phase!=='done'||b.settled||s.rampart.active?.id!==b.m.id)return
  b.settled=true
  const r=s.rampart,id=b.m.id,run=b.milestones,earned=run&~r.marks[id],before=medals(r),items={}
  r.active=null
  if(b.won){
    r.wins++;r.marks[id]|=run;r.best[id]=Math.max(r.best[id],b.lives)
    for(let i=0;i<3;i++)if(earned&(1<<i)){
      for(const [k,v] of Object.entries(emblemReward(b.m,i)))items[k]=(items[k]||0)+v
    }
    award(s,items)
  }
  const total=medals(r)
  const opened=DECREES.filter(d=>d[2]>before&&d[2]<=total).map(d=>d[0])
  return {run,earned,items,opened,total,next:b.won&&canPlay(s,id+1)}
}
