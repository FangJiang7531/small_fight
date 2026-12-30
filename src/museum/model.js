import {SIGILS, STAR_SIGNS, museumBonuses, signState, socketCount} from '../chronicle.js'
import {lineup, power} from '../world.js'

export const strategies=['战力','生命','技能','暴击','攻击','攻速']
export const validOutfit=(s,ids)=>Array.isArray(ids)&&ids.length<=socketCount(s)&&
  new Set(ids).size===ids.length&&Array.from(ids).every(i=>Number.isInteger(i)&&i>=0&&i<SIGILS.length&&s.chronicle.sigils[i]>0)
export const sameOutfit=(a,b)=>a.length===b.length&&a.every(i=>b.includes(i))

// 有多余的佩戴位时保留原来的藏品，例如三格中佩戴“双星座”不会摘掉第三件。
export function forSign(s,id){
  if(!Number.isInteger(id)||!STAR_SIGNS[id]||!signState(s.chronicle,id).lit)return
  const group=STAR_SIGNS[id][1],use=socketCount(s)
  if(group.length>use)return
  const extra=s.chronicle.worn.filter(i=>!group.includes(i)).slice(0,use-group.length)
  return [...group,...extra]
}
export function tryOutfit(s,ids){
  if(!validOutfit(s,ids))return
  const before=museumBonuses(s.chronicle).total,after=museumBonuses(s.chronicle,ids).total
  const old=lineup(s)
  const next={...old,crest:{...old.crest}}
  for(const key in before)next.crest[key]+=after[key]-before[key]
  return {ids,before,after,delta:power(next)-power(old)}
}

// 每次点击才枚举至多 364 种穿搭。按选定属性排序，同值优先当前阵容的实际战力。
export function suggest(s,kind){
  const stat=strategies[kind]
  if(!Number.isInteger(kind)||!stat)return
  const c=s.chronicle,list=SIGILS.map((_,i)=>i).filter(i=>c.sigils[i]),n=Math.min(list.length,socketCount(s))
  if(!n)return
  const squad=lineup(s),before=museumBonuses(c).total,base=power(squad)
  const visiting=[]
  let best
  function visit(start){
    if(visiting.length<n){
      for(let i=start;i<=list.length-n+visiting.length;i++){
        visiting.push(list[i]);visit(i+1);visiting.pop()
      }
      return
    }
    const after=museumBonuses(c,visiting).total,amount=after[stat]||0
    if(best&&amount<best.amount-1e-8)return
    const crest={...squad.crest}
    for(const key in before)crest[key]+=after[key]-before[key]
    const delta=power({...squad,crest})-base
    if(!best||amount>best.amount+1e-8||delta>best.delta||delta===best.delta&&sameOutfit(visiting,c.worn)){
      best={amount,delta,after,before,ids:[...visiting]}
    }
  }
  visit(0)
  return best
}
