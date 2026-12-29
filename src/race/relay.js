import {compare} from './course.js'

// 周赛共 22 环。在第 7 环、第 15 环切分。各棒的时间包含飞手当时的能量和冲刺状态。
export const RELAY=['启航 · 1 至 7 环','逐风 · 8 至 15 环','冲线 · 16 环至终点']
export function parts(f){
  if(!f?.finished||f.route.id!==3||f.splits.length!==22)return
  const a=f.splits[6],b=f.splits[14]
  return [a,b-a,f.tick-b]
}
export const personalOrder=(a,b)=>compare(a,b)||a.at-b.at||a.id-b.id
export function bestRelay(members){
  if(members.length<3)return null
  // 固定其他两棒后，至多两人不可用，所以每棒只需留前三名，即可得到全局最短的无重复组合。
  const top=[0,1,2].map(k=>[...members].sort((a,b)=>a.legs[k]-b.legs[k]||personalOrder(a,b)).slice(0,3))
  let best=null
  for(const a of top[0])for(const b of top[1])for(const c of top[2]){
    if(a.id===b.id||a.id===c.id||b.id===c.id)continue
    const tick=a.legs[0]+b.legs[1]+c.legs[2]
    if(!best||best.tick>tick)best={tick,legs:[a,b,c].map(({id,avatar,name,pilot,legs},j)=>({id,avatar,name,pilot,tick:legs[j]}))}
  }
  return best
}
