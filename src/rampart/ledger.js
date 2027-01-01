// 每个来源由塔位和类型共同标识。拆塔、改建、炮弹在途或火焰延烧，仍记在原塔名下。
// 这里只保存实战观测值。结算和军令从不读取战报。
export const METEOR=4
export const line=()=>({sources:[],escaped:[],casts:0,hits:0,time:0})
export function recordImpact(entry,slot,kind,damage,kill){
  if(!entry||damage<=0)return
  let src=entry.sources.find(x=>x.slot===slot&&x.kind===kind)
  if(!src){
    src={slot,kind,damage:0,kills:0}
    entry.sources.push(src)
  }
  src.damage+=damage
  if(kill)src.kills++
}
const upto=(x,n)=>Number.isInteger(x)&&x>=0&&x<=n
const measure=(x,n)=>Number.isFinite(x)&&x>=0&&x<=n
function copyWave(raw,slots){
  if(!raw||!Array.isArray(raw.sources)||raw.sources.length>slots*4+1||
      !Array.isArray(raw.escaped)||raw.escaped.length>12||!upto(raw.casts,999)||!upto(raw.hits,raw.casts)||!measure(raw.time,7200))return null
  const taken=new Set(),sources=[],escaped=[]
  for(const e of raw.sources){
    if(!e||!upto(e.kind,4)||!(e.kind===METEOR?e.slot===-1:upto(e.slot,slots-1))||
      !upto(e.kills,256)||!measure(e.damage,1e8))return null
    const key=e.slot*5+e.kind
    if(taken.has(key))return null
    taken.add(key)
    sources.push({slot:e.slot,kind:e.kind,damage:e.damage,kills:e.kills})
  }
  for(const e of raw.escaped){
    if(!e||!upto(e.id,14)||!upto(e.lane,1))return null
    escaped.push({id:e.id,lane:e.lane})
  }
  return {sources,escaped,casts:raw.casts,hits:raw.hits,time:raw.time}
}
// 旧版存档缺少早先波次的记录。保留检查点，界面明确标出缺失的波次。
export const copyLedger=(raw,count,slots)=>Array.from({length:count},(_,i)=>copyWave(raw?.[i],slots))
export function rollup(waves){
  const all=line()
  for(const w of waves)if(w){
    all.time+=w.time;all.hits+=w.hits;all.casts+=w.casts
    all.escaped.push(...w.escaped)
    for(const e of w.sources){
      let src=all.sources.find(x=>x.slot===e.slot&&x.kind===e.kind)
      if(!src){src={...e};all.sources.push(src)}
      else {src.damage+=e.damage;src.kills+=e.kills}
    }
  }
  all.sources.sort((a,b)=>b.damage-a.damage||a.slot-b.slot)
  all.damage=all.sources.reduce((sum,e)=>sum+e.damage,0)
  all.kills=all.sources.reduce((sum,e)=>sum+e.kills,0)
  return all
}
