import {PLOTS,INTENTS,LABELS} from './book.js'

// 一次落子由目的列和招式组成。预览、执行与读档重演走同一个结算函数。
const lane=x=>Number.isInteger(x)&&x>=0&&x<=2
const phaseOf=(hp,p)=>hp*3<=p.hp?2:hp*3<=p.hp*2?1:0
export const summit=(id,hero,dragon,style,rank)=>{
  const p=PLOTS[id],life=31+rank+(hero===8?12:0)-(style===1?6:style===4?8:0)
  return {id,hero,dragon,style,rank,max:life,hp:life,enemy:p.hp,guard:p.guard,turn:0,pos:1,hits:0,phase:0,
    energy:style===1?3:1,ice:-1,burn:-1,broken:false,shatters:0,streak:0,finished:false,won:false}
}
export const guardCap=b=>PLOTS[b.id].guard+b.phase
export const range=(b,x)=>lane(x)&&b.ice!==x&&(b.id<3||Math.abs(b.pos-x)<2)
export const price=(b,a)=>a===3?(b.hero===7?4:5):a===2?2:0
export const badges=b=>b.won?1+(b.hits<=1?2:0)+(b.turn<=PLOTS[b.id].par?4:0):0
const cycle=[1,0,2,1,2,0,0,2,1,0,2,2,1,0,1,2,0]
export function intent(b){
  const p=PLOTS[b.id],t=b.turn,moves=p.moves
  const key=moves[t%moves.length],next=moves[(t+1)%moves.length]
  const [name,damage,desc]=INTENTS[key]
  const stance=cycle[(t*2+p.id*3+1+b.phase)%cycle.length]
  let weak=cycle[(t+p.id*2+b.phase*5+2)%cycle.length]
  if(t===0&&p.id===0)weak=2
  const strength=damage?damage+b.phase*2+p.tier:0
  const all=key==='slam'||key==='eclipse',pair=key==='cleave'||key==='ice'
  const hazard=key==='fire'||key==='drain'?b.pos:stance
  const area=LABELS.map((_,x)=>strength&&(all||(pair?x!==stance:x===hazard))?strength:0)
  const harm=area.map((v,x)=>v+(x===b.burn?9:0))
  const freeze=key==='ice'?(stance+1+t%2)%3:-1
  const mark=key==='fire'?hazard:-1
  return {name,key,next:INTENTS[next][0],desc,weak,area,harm,freeze,mark}
}

export function project(b,x,a){
  if(b.finished||!range(b,x)||!Number.isInteger(a)||a<0||a>3||b.energy<price(b,a))return null
  const plan=intent(b),weak=x===plan.weak,hero=b.hero,style=b.style
  const counter=a===1&&plan.harm[x]>0,cast=a===3
  const power=Math.floor(b.rank/2)
  const inc=hero===6?1:0
  let damage=[
    (weak?20+(hero===1?5:0):10-(style===3?3:0)),
    counter?10+(hero===8?7:0)+(style===2?5:0):3,
    weak?15:9,
    [34,20,22][b.dragon]+(weak?10:0)+(style===4?13:0)
  ][a]+power
  if(hero===5&&b.enemy*10<=PLOTS[b.id].hp*3)damage+=9
  if(b.broken)damage=Math.floor(damage*1.65)+(hero===2?14:0)+(weak&&style===3?6:0)
  const chip=[weak?2:1,counter?1:0,3+(weak?1:0)+(hero===3?1:0),2][a]
  const shattered=b.guard<=chip
  const iceCast=cast&&b.dragon===1
  const interrupt=shattered||iceCast||plan.key==='wall'&&weak
  const killed=damage>=b.enemy
  const shield=(hero===0?2:0)+(a===1?22:0)
  const harm=killed||interrupt?0:Math.max(0,plan.harm[x]-shield)
  const heal=(hero===4&&counter?5:0)+(cast&&b.dragon===2?15:0)
  const gain=a===0?1+Number(weak)+inc:a===1?1+Number(counter)+Number(style===2):0
  const loss=harm&&plan.area[x]?(plan.key==='drain'?2:plan.key==='eclipse'?1:0):0
  const energy=Math.max(0,Math.min(6,b.energy-price(b,a)+gain)-loss)
  const repair=plan.key==='wall'&&!interrupt&&!killed
  const p=PLOTS[b.id]
  const enemy=Math.min(p.hp,Math.max(0,b.enemy-damage)+(repair?12:0))
  const phase=Math.max(b.phase,phaseOf(enemy,p))
  const guard=shattered||repair?p.guard+phase:b.guard-chip
  const hp=Math.max(0,Math.min(b.max,b.hp+heal)-harm)
  const won=enemy===0,finished=won||hp===0||b.turn+1>=p.limit
  const after={...b,hp,enemy,guard,phase,energy,won,finished,pos:x,turn:b.turn+1,hits:b.hits+Number(harm>0),
    shatters:b.shatters+Number(shattered),ice:interrupt?-1:plan.freeze,burn:interrupt?-1:plan.mark,broken:shattered,
    streak:weak?b.streak+1:0}
  return {after,x,a,plan,damage,weak,chip,shattered,iceCast,interrupt,killed,shield,harm,heal,repair,counter,delta:energy-b.energy,follow:b.broken}
}
export const encodeMove=(x,a)=>x*4+a
export function reenter(run){
  const {id,hero,dragon,style,rank,orders}=run
  let b=summit(id,hero,dragon,style,rank)
  for(const code of orders){
    if(!Number.isInteger(code)||code<0||code>=12)throw Error('无效指令')
    const result=project(b,Math.floor(code/4),code%4)
    if(!result)throw Error('无效回合')
    b=result.after
  }
  return b
}
