import {FOES} from '../content.js'
import {QUARTERS,MISSIONS,GUNS,STRENGTH,startFunds,hasAir,progressAt,rangeOf,COST,roadsFor,matchGoal} from './book.js'

import {METEOR,recordImpact,copyLedger,line} from './ledger.js'

export const STEP=1/30
const sq=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2
const num=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
const clean=t=>t?{kind:t.kind,level:t.level,path:t.path,priority:t.priority}:null
const moving=t=>t?{...clean(t),reload:0,salvo:0,sparks:0}:null
const types=[
  [0,0,3,1],[1,2,0,0],[3,1,2,0],[0,4,4,2],[1,3,0,2],[1,2,4,3],[3,5,1,2],[4,2,5,3]
]
export function roster(m,wave){
  const z=QUARTERS[m.zone],pair=types[(m.id+wave)%types.length]
  const n=6+wave+Math.floor(m.id*.67)
  const last=wave===m.waves-1
  const rows=[]
  const gap=Math.max(.33,.77-m.id*.025-wave*.04)
  for(let k=0;k<n;k++){
    const role=pair[k%pair.length]
    let id=z.units[role]
    if(m.id===0)id=wave===0?0:wave===1?k%3===2?1:0:k===n-1?6:1
    if(m.id===1&&wave===1&&k%2===0)id=3
    if(last&&k===n-1)id=m.boss?z.enemy:z.units[m.id===0?5:4]
    const lane=m.id<=1?0:(Math.floor(k/2)+wave+m.id)%2
    const air=hasAir(id),boss=id>11
    const scale=1+m.id*.064+m.id*m.id*.003+wave*.105
    const hp=Math.round((39+m.id*2.4)*FOES[id].hp*scale*(boss?1.14:k===n-1?1.42:1))
    const speed=(boss?38:FOES[id].speed*.79)*(1+Math.min(.28,m.id*.026))
    const bounty=boss?24:4
    rows.push({id,at:.14+k*gap+(k>5?.44:0),lane,max:hp,speed,boss,air,bounty,
      armor:Math.min(.75,FOES[id].armor*1.45+(id===7?.16:0)),weight:boss?STRENGTH:hp>235?3:2})
  }
  return rows
}
export const waveBonus=m=>62+m.zone*7
export const hotCost=t=>GUNS[t.kind].price[t.level]
export const refund=t=>Math.floor(COST(t)*.8)
export const power=(t,d)=>Math.round([[14,26,42],[47,91,148],[11,23,38],[21,38,63]][t.kind][t.level-1]*(d===1?1.1:1))
export const PERIOD=[.48,1.38,1.14,.88]
export const meteorDelay=d=>d===2?7:11
export const firepower=(id,d)=>Math.round((120+id*15)*(d===2?1.55:1))
export const MISSILE_RANGE=65

export class Siege{
  constructor(id,stars=0,doctrine=0,checkpoint=null){
    const m=MISSIONS[id]
    this.m=m;this.doctrine=doctrine;this.stars=stars
    this.lines=roadsFor(m)
    this.pads=QUARTERS[m.zone].pads.map(([x,y])=>({x,y}))
    this.towers=checkpoint?checkpoint.towers.map(moving):this.pads.map(()=>null)
    this.funds=checkpoint?.funds??startFunds(m,stars,doctrine)
    this.lives=checkpoint?.lives??STRENGTH
    this.wave=checkpoint?.wave||0
    this.kills=checkpoint?.kills||0
    this.ledger=copyLedger(checkpoint?.ledger,this.wave,this.pads.length)
    this.clock=0;this.elapsed=0;this.rotation=0;this.cast=0;this.seq=0;this.spawned=0
    this.phase='deploy';this.won=null;this.settled=false
    this.creeps=[];this.shots=[];this.list=roster(m,this.wave)
    this.emit=null
  }
  snapshot(){
    if(this.phase!=='deploy')return null
    return {id:this.m.id,stars:this.stars,doctrine:this.doctrine,wave:this.wave,lives:this.lives,
      kills:this.kills,funds:this.funds,towers:this.towers.map(clean),ledger:copyLedger(this.ledger,this.wave,this.pads.length)}
  }
  get milestones(){return !this.won?0:1+(this.lives===STRENGTH?2:0)+(matchGoal(this.m.id,this.towers)?4:0)}
  build(pad,kind){
    if(this.won!==null||!num(pad,this.pads.length-1)||!num(kind,3)||this.towers[pad])return false
    const price=GUNS[kind].price[0]
    if(this.funds<price)return false
    this.funds-=price
    this.towers[pad]=moving({kind,level:1,path:-1,priority:0})
    this.emit?.('build',{pad});return true
  }
  improve(pad,path=-1){
    const t=this.towers[pad]
    if(this.won!==null||!t||t.level>=3||this.funds<hotCost(t)||!num(pad,this.pads.length-1))return false
    if(t.level===1?path!==-1:!num(path,1))return false
    this.funds-=hotCost(t);t.level++;t.path=path
    this.emit?.('build',{pad});return true
  }
  dispose(pad){
    const t=this.towers[pad]
    if(this.won!==null||!t||!num(pad,this.pads.length-1))return false
    if(this.funds+refund(t)<GUNS[0].price[0]&&this.towers.filter(Boolean).length===1)return false
    this.funds+=refund(t);this.towers[pad]=null
    this.emit?.('sell',{pad});return true
  }
  switchPriority(pad){
    const t=this.towers[pad]
    if(this.won!==null||!t||!num(pad,this.pads.length-1))return false
    t.priority=(t.priority+1)%3;return true
  }
  waveStart(){
    if(this.phase!=='deploy'||!this.towers.some(Boolean))return false
    this.phase='running'
    this.ledger[this.wave]=line()
    this.elapsed=0;this.spawned=0;this.cast=0
    this.towers.forEach(t=>{if(t){t.reload=0;t.salvo=0}})
    this.emit?.('wave',this.wave)
    return true
  }
  castMeteor(x,y){
    if(this.phase!=='running'||this.cast>0||!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>360||y<0||y>450)return false
    this.cast=meteorDelay(this.doctrine)
    this.ledger[this.wave].casts++
    const center={x,y}
    this.emit?.('meteor',center)
    this.shots.push({kind:4,x,y,arrive:this.clock+.16,damage:firepower(this.m.id,this.doctrine)})
    return true
  }
  summon(row){
    const line=this.lines[row.lane],origin=progressAt(line,0)
    const mob={...row,seq:this.seq++,hp:row.max,line,d:0,left:line.total,slow:0,slowPct:0,frozen:0,mark:0,
      fire:0,broken:0,hit:0,castAt:1.8,burnRate:0,...origin}
    this.creeps.push(mob)
    if(row.boss)this.emit?.('boss',mob)
  }
  attack(target,damage,pierce,slot,kind){
    if(target.hp<=0)return
    const guard=target.armor*(target.broken>0?.45:1)
    const hit=damage*(1-guard*(1-pierce))*(target.mark>0?1.32:1)
    recordImpact(this.ledger[this.wave],slot,kind,Math.min(target.hp,hit),hit>=target.hp)
    target.hp-=hit
    if(hit>=2){target.hit=.092;this.emit?.('hit',{target,amount:Math.round(hit)})}
    if(target.hp<=0){
      this.kills++;this.funds+=target.bounty
      this.emit?.('kill',target)
    }
  }
  launch(i,t){
    const center=this.pads[i],kind=t.kind,r=rangeOf(t,this.doctrine),r2=r*r
    const candidates=[]
    for(const e of this.creeps){
      if(e.hp<=0||sq(e,center)>r2||kind===1&&e.air)continue
      const fav=kind===0?e.air:kind===3?e.slow>0:false
      const value=t.priority===1?-e.hp*20+e.left:t.priority===2?-e.speed*30+e.left:e.left-(fav?160:0)
      candidates.push({e,value})
    }
    if(!candidates.length)return
    candidates.sort((a,b)=>a.value-b.value)
    const target=candidates[0].e
    const damage=power(t,this.doctrine)
    t.reload=PERIOD[kind]/(this.doctrine===3?1.15:1);t.salvo++;t.sparks=.12
    if(kind!==3){
      const span=[.13,.29,.19][kind]
      for(let n=0;n<(kind===0&&t.path===1?2:1);n++){
        const mark=candidates[n]?.e||target
        const shot={kind,slot:i,from:center,target:mark,arrive:this.clock+span,span,path:t.path,level:t.level,salvo:t.salvo,damage}
        this.shots.push(shot)
        this.emit?.('shot',shot)
      }
      return
    }
    const chain=[target]
    while(chain.length<(t.path===0?6:t.path===1?2:3)){
      const previous=chain.at(-1)
      let nearest=null,ds=66**2
      for(const e of this.creeps)if(e.hp>0&&!chain.includes(e)&&sq(e,previous)<=ds){nearest=e;ds=sq(e,previous)}
      if(!nearest)break
      chain.push(nearest)
    }
    this.emit?.('bolt',{from:center,chain})
    chain.forEach((e,j)=>this.attack(e,damage*(t.path===1&&chain.length===1?2.35:t.path===1?1.35:1)*
      (e.slow>0?(this.doctrine===3?2.1:1.5):1)*(t.path===0?.89:.77)**j,1,i,kind))
  }
  impact(shot){
    const {kind,path,damage,level,salvo}=shot,target=shot.target||shot
    if(kind===0){
      if(target.hp>0)this.attack(target,damage*(path===0?(target.boss?2.5:1.5):path===1?.85:1),path===0?1:0,shot.slot,kind)
      return
    }
    const radius=kind===4?MISSILE_RANGE:kind===1?(path===1?57:42):36+level*3
    let struck=false
    this.emit?.('splash',{kind,x:target.x,y:target.y,radius})
    for(const e of this.creeps){
      if(e.hp<=0||sq(e,target)>radius**2)continue
      if(kind===1){
        if(e.air)continue
        if(path===0){e.fire=3;e.burnRate=damage*.26;e.burnSlot=shot.slot}
        if(path===1)e.broken=4
        this.attack(e,damage*(e===target?1:.72),0,shot.slot,kind)
      }else if(kind===2){
        e.slow=1.7;e.slowPct=[0,.37,.46,.51][level]*(e.boss?.62:1)
        if(path===0&&salvo%3===0)e.frozen=e.boss?.36:.94
        if(path===1)e.mark=2.1
        this.attack(e,damage,.6,shot.slot,kind)
      }else{
        if(!struck){struck=true;this.ledger[this.wave].hits++}
        e.frozen=e.boss?.3:.7;this.attack(e,damage,1,-1,METEOR)
      }
    }
  }
  step(){
    if(this.phase!=='running')return
    this.clock+=STEP;this.elapsed+=STEP;this.ledger[this.wave].time=this.elapsed;this.cast=Math.max(0,this.cast-STEP)
    while(this.spawned<this.list.length&&this.elapsed>=this.list[this.spawned].at)this.summon(this.list[this.spawned++])
    let j=0
    for(const shot of this.shots){
      if(shot.arrive<=this.clock)this.impact(shot)
      else this.shots[j++]=shot
    }
    this.shots.length=j
    for(let i=0;i<this.towers.length;i++){
      const tower=this.towers[i]
      if(!tower)continue
      tower.sparks=Math.max(0,tower.sparks-STEP)
      tower.reload-=STEP
      if(tower.reload<=0)this.launch(i,tower)
    }
    for(const e of this.creeps){
      if(e.hp<=0)continue
      if(e.fire>0)this.attack(e,e.burnRate*STEP,1,e.burnSlot,1)
      if(e.hp<=0)continue
      if(e.id===11&&this.elapsed>=e.castAt){
        e.castAt=this.elapsed+3.5
        for(const friend of this.creeps)if(!friend.boss&&friend.hp>0&&sq(e,friend)<60**2)friend.hp=Math.min(friend.max,friend.hp+friend.max*.095)
        this.emit?.('heal',e)
      }
      for(const key of ['slow','frozen','mark','fire','broken','hit'])if(e[key]>0)e[key]=Math.max(0,e[key]-STEP)
      const pace=e.frozen>0?0:e.slow>0?1-e.slowPct:1
      e.d+=e.speed*STEP*pace
      e.left=e.line.total-e.d
      Object.assign(e,progressAt(e.line,e.d))
      if(e.left<=6){
        e.hp=0;this.lives=Math.max(0,this.lives-e.weight)
        this.ledger[this.wave].escaped.push({id:e.id,lane:e.lane})
        this.emit?.('leak',e)
      }
    }
    this.creeps=this.creeps.filter(e=>e.hp>0)
    if(!this.lives){this.phase='done';this.won=false}
    else if(!this.creeps.length&&this.spawned===this.list.length){
      this.shots.length=0
      if(this.wave+1===this.m.waves){this.phase='done';this.won=true}
      else{
        this.funds+=waveBonus(this.m);this.wave++;this.phase='deploy';this.cast=0
        this.list=roster(this.m,this.wave)
        this.emit?.('clear',this.wave)
      }
    }
  }
}
