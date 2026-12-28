import {PLOTS,TRAITS,STYLES,stylesAllowed,canHunt,rewardFor,totalStars} from './book.js'
import {badges,project,encodeMove,reenter} from './duel.js'

export const blankHunt=()=>({medals:PLOTS.map(()=>0),fastest:PLOTS.map(()=>0),bests:PLOTS.map(()=>null),
  lead:0,dragon:0,style:0,clears:0,active:null})
export const growth=(s,h,d)=>Math.min(6,Math.floor((s.heroes[h]-1)/20)+Math.floor((s.dragons[d]-1)/25))
const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
const choose=(s,hero,dragon,style)=>valid(hero,TRAITS.length-1)&&!!s.heroes[hero]&&valid(dragon,2)&&!!s.dragons[dragon]&&valid(style,stylesAllowed(s.hunt)-1)

export function readHunt(raw,s){
  const h=blankHunt()
  if(raw===undefined)return h
  const ok=v=>{if(!v)throw Error('猎场战记无效')}
  for(const k of ['medals','fastest','bests'])ok(Array.isArray(raw?.[k])&&raw[k].length===PLOTS.length)
  const state={...s,hunt:h}
  const verify=(record,id,finished)=>{
    ok(record&&valid(record.id,PLOTS.length-1)&&record.id===id&&canHunt(state,id))
    const {hero,dragon,style,rank,orders}=record
    ok(choose(state,hero,dragon,style)&&valid(rank,growth(s,hero,dragon)))
    ok(Array.isArray(orders)&&orders.length<=PLOTS[id].limit)
    const run={id,hero,dragon,style,rank,orders:orders.slice()}
    const result=reenter(run)
    ok(finished?result.won:!result.finished)
    return run
  }
  for(const {id,limit} of PLOTS){
    const mark=raw.medals[id],time=raw.fastest[id]
    ok([0,1,3,5,7].includes(mark)&&valid(time,limit))
    ok(!mark?time===0&&raw.bests[id]===null:time>=1&&canHunt(state,id))
    if(mark)ok(!!(mark&4)===(time<=PLOTS[id].par))
    h.medals[id]=mark;h.fastest[id]=time
  }
  for(const {id} of PLOTS)if(h.medals[id]){
    const run=verify(raw.bests[id],id,true)
    const result=reenter(run)
    ok(h.fastest[id]===result.turn&&(h.medals[id]&badges(result))===badges(result))
    h.bests[id]=run
  }
  ok(choose(state,raw.lead,raw.dragon,raw.style)&&valid(raw.clears,1e9)&&raw.clears>=h.medals.filter(Boolean).length)
  if(raw.active!==null)h.active=verify(raw.active,raw.active?.id,false)
  return {...h,lead:raw.lead,dragon:raw.dragon,style:raw.style,clears:raw.clears}
}
export function enterHunt(s,id,hero,dragon,style){
  const h=s.hunt
  if(!canHunt(s,id)||h.active||!choose(s,hero,dragon,style))return
  h.lead=hero;h.dragon=dragon;h.style=style
  h.active={id,hero,dragon,style,rank:growth(s,hero,dragon),orders:[]}
  return reenter(h.active)
}
// 战斗状态只保存选择历史。已打完的行动逐个复算，让断点恢复、战报和预览一致。
export function huntTurn(s,turn,x,a){
  const h=s.hunt,run=h.active
  if(!run||run.orders.length!==turn)return
  const outcome=project(reenter(run),x,a)
  if(!outcome)return
  run.orders.push(encodeMove(x,a))
  const b=outcome.after
  if(!b.finished)return {outcome}
  h.active=null
  const id=b.id,marks=badges(b),newMarks=marks&~h.medals[id],items={}
  let record=false
  const before=totalStars(h)
  if(b.won){
    if(!h.fastest[id]||h.fastest[id]>b.turn||h.fastest[id]===b.turn&&reenter(h.bests[id]).hits>b.hits){
      h.fastest[id]=b.turn;h.bests[id]=run;record=true
    }
    h.clears++;h.medals[id]|=marks
    for(let k=0;k<3;k++)if(newMarks&(1<<k)){
      for(const [key,n] of Object.entries(rewardFor(PLOTS[id],k))){
        items[key]=(items[key]||0)+n
        s.bag[key]+=n
      }
    }
  }
  const unlocked=STYLES.filter(v=>v[2]>before&&v[2]<=totalStars(h)).map(v=>v[0])
  return {outcome,result:{items,marks,newMarks,record,unlocked,run}}
}
