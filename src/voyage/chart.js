import {BLESS,CHAPTERS} from '../content.js'
import {bump,merge,mul,unlocked} from '../world.js'
import {randomStream} from '../battle.js'

// 每条航线独立锁定出港时的关卡与海图。升级队伍、跨天或退出战斗都不会改写航途。
export const SEAS=[
  {name:'铃风群岛',stage:10,trips:0,stops:6,leader:12,bonus:1,threat:1,weather:1,story:'灯塔沉默了。顺着船队的信标，把春风捎回港口。'},
  {name:'白鲸雪峡',stage:20,trips:1,stops:7,leader:13,bonus:1.45,threat:1.22,weather:3,story:'冰山合拢前，突破冻土领主的封锁，把驳船拖出冰峡。'},
  {name:'烬潮之眼',stage:40,trips:3,stops:8,leader:15,bonus:2,threat:1.55,weather:2,story:'熔潮袭来。在朱楼岛重燃航标，迎战深渊龙王。'}
]
export const FLEET=[
  {name:'候风号',pic:'mailship',trips:0,effect:'开战时额外获得 25 怒气'},
  {name:'白鲸号',pic:'port4',trips:1,effect:'每战全军获得生命上限 18% 的护盾'},
  {name:'乘星号',pic:'fleet5',trips:3,effect:'携带 3 箱货物启航，英雄和巨龙冷却缩短 10%'}
]
export const SCHOOLS=[
  {name:'赤焰',icon:'fleet6',skills:[0,2,6],effect:'攻击提升',amount:[0,0,14,28]},
  {name:'青潮',icon:'fleet7',skills:[1,5,7],effect:'开战护盾',amount:[0,0,18,36]},
  {name:'岚风',icon:'fleet8',skills:[3,4,8],effect:'技能冷却缩短',amount:[0,0,15,30]}
]
// 航运委托只检验实际走过的路。出港前可预览，完成第一站后锁定。
export const ORDERS=[
  {name:'满舱归港',icon:'chest',label:'装货',unit:'箱',goal:[10,12,14],loot:{ore:24,scale:16},hint:'搜寻货舱和强敌。乘星号的初始货物也算在内。'},
  {name:'护航先锋',icon:'m14',label:'强敌',unit:'艘',goal:[2,2,2],loot:{book:6,star:10},hint:'击败标红的强敌旗舰两次。一般哨站和终点首领不计。'},
  {name:'双风交响',icon:'fleet8',label:'共鸣',unit:'系',goal:[2,2,2],loot:{elixir:5,firepot:15},hint:'让两系各拥有至少两种祝福。沿途多选圣坛、灯塔或战斗。'}
]
export const schoolId=id=>SCHOOLS.findIndex(c=>c.skills.includes(id))
export const resonance=v=>SCHOOLS.map(c=>c.skills.filter(id=>v.bless.includes(id)).length)
export const canSail=(s,id)=>!!SEAS[id]&&s.stage>=SEAS[id].stage&&s.tripsDone>=SEAS[id].trips
const number=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max
const ensure=x=>{if(!x)throw Error('远航记录不完整')}
export function previewVoyage(s,sea=0,hull=0,order=0){
  const origin=Math.max(s.stage,SEAS[sea].stage)
  return {sea,hull,order,origin,seed:(s.today.day*17+s.tripsDone*67+sea*1213)>>>0,step:0,route:0,trace:[],bless:[]}
}
export function embark(s,sea=0,hull=0,order=0){
  if(!unlocked(s,'travel')||s.travel||!number(sea,2)||!number(hull,2)||!number(order,2)||!canSail(s,sea)||s.tripsDone<FLEET[hull].trips)return false
  s.travel=previewVoyage(s,sea,hull,order)
  return true
}
const types={
  fight:{kind:'哨站',label:'夺回哨所',icon:'swords',cargo:1,battle:true,blessing:true},
  elite:{kind:'强敌',label:'拦截旗舰',icon:'m14',cargo:3,battle:true,blessing:true},
  bless:{kind:'圣坛',label:'古风圣坛',icon:'feather',cargo:0,blessing:true},
  cache:{kind:'货舱',label:'打捞浮舱',icon:'chest',cargo:4},
  beacon:{kind:'灯塔',label:'点燃航灯',icon:'compass',cargo:1,blessing:true},
  boss:{kind:'首领',label:'风暴之眼',icon:'m15',cargo:0,battle:true}
}
// 交替排列的两路、三路节点。走灯塔可跨越整片风墙，任意挑选下一层。
export function connected(a,b){
  return b.row===a.row+1&&(b.type==='boss'||a.type==='beacon'||Math.abs(a.x-b.x)<37)
}
export function chartRows(v){
  const sea=SEAS[v.sea??0]
  const rng=randomStream(v.seed^0x35be9201)
  const roll=n=>Math.floor(rng()*n)
  const orders=SCHOOLS.map(s=>{
    const list=s.skills.slice(),offset=roll(3)
    return list.slice(offset).concat(list.slice(0,offset))
  })
  const rows=[]
  for(let row=0;row<sea.stops;row++){
    const final=row===sea.stops-1
    const spread=row%2===1
    let list
    if(final)list=['boss']
    else if(row===0)list=['fight','bless']
    else if(row===2||row===sea.stops-2)list=spread?['fight','elite','fight']:['fight','elite']
    else if(spread)list=roll(2)?['fight','bless','cache']:['beacon','fight','cache']
    else list=['beacon',roll(2)?'cache':'elite']
    // 首站左侧保证有战斗路线，便于第一趟熟悉操作。
    if(row>0&&roll(2))list.reverse()
    const offset=roll(3)
    rows.push(list.map((type,col)=>{
      const school=(offset+col)%3,info=types[type]
      const x=list.length===1?50:list.length===2?[30,70][col]:[16,50,84][col]
      const bless=info.blessing?orders[school][Math.floor(row/3)]:null
      return {...info,type,row,col,id:row*3+col,x,bless,icon:final?'m'+sea.leader:info.icon}
    }))
  }
  return rows
}
export const sailed=(v,rows=chartRows(v))=>(v.trace||[]).map(id=>rows[Math.floor(id/3)][id%3])
export function cargo(v,rows=chartRows(v)){
  const history=sailed(v,rows)
  const overflow=history.filter(n=>n.blessing).length+(v.oldCount||0)-v.bless.length
  return (v.hull===2?3:0)+history.reduce((n,a)=>n+a.cargo,0)+2*Math.max(0,overflow)
}
export function orderStatus(v,i=v.order,boxes=cargo(v)){
  const job=ORDERS[i]
  if(!job)return null
  const current=i===0?boxes:i===1?sailed(v).filter(n=>n.type==='elite').length:resonance(v).filter(n=>n>=2).length
  const target=job.goal[v.sea]
  return {...job,current,target,done:current>=target,prize:mul(job.loot,SEAS[v.sea].bonus)}
}
// 以实际航迹为起点，只遍历余下的相邻航标。优先达成委托，其次少打仗，平局再择货多的航线。
// 路线提示从不替玩家推进，也不推断战斗一定能胜利。
export function orderPlan(v,rows=chartRows(v)){
  const boxes=cargo(v,rows),job=orderStatus(v,v.order,boxes)
  if(!job||job.done)return null
  const ids=[],schools=resonance(v)
  let best=null,ceiling=0
  function visit(node,hold,elites,fights){
    ids.push(node.id)
    if(node.battle)fights++
    if(node.type==='elite')elites++
    hold+=node.cargo
    const id=node.bless==null?-1:schoolId(node.bless)
    if(id>=0&&++schools[id]>3)hold+=2
    if(node.type==='boss'){
      const score=v.order===0?hold:v.order===1?elites:schools.filter(n=>n>=2).length
      ceiling=Math.max(ceiling,score)
      if(score>=job.target&&(!best||fights<best.fights||fights===best.fights&&hold>best.boxes)){
        best={ids:ids.slice(),fights,boxes:hold}
      }
    }else for(const next of rows[node.row+1])if(connected(node,next))visit(next,hold,elites,fights)
    if(id>=0)schools[id]--
    ids.pop()
  }
  for(const n of choices(v,rows))visit(n,boxes,v.order===1?job.current:0,0)
  return best||{ids:[],ceiling}
}
export function choices(v,rows=chartRows(v)){
  const last=sailed(v,rows).at(-1)
  return rows[v.step]?.filter(a=>!last||connected(last,a))||[]
}
export const routes=s=>s.travel?choices(s.travel):[]
export const ongoing=(v,node)=>v.bless.includes(node.bless)
export function landing(v,node){
  // 两次路过相同风脉时，自动转为同系尚未学会的祝福。三份集齐改存货舱。
  if(node.bless==null||!ongoing(v,node))return node
  const alt=SCHOOLS[schoolId(node.bless)].skills.find(id=>!v.bless.includes(id))
  return {...node,bless:alt??null,extra:alt==null?2:0}
}
function advance(v,node){
  const chosen=landing(v,node)
  if(chosen.bless!=null)v.bless.push(chosen.bless)
  v.trace.push(chosen.id)
  v.route=0;v.step++
  return chosen
}
// 重新走到某一站，显示当时实际领悟的祝福，而非按如今的祝福栏再次换算。
export function visitedStop(v,node,rows=chartRows(v)){
  if(!v.trace.includes(node.id))return
  const copy={...v,step:v.old||0,trace:[],bless:v.bless.slice(0,v.oldCount||0)}
  for(const stop of sailed(v,rows)){
    const result=advance(copy,stop)
    if(stop.id===node.id)return result
  }
}
export function steer(s,i){
  const v=s.travel,node=routes(s)[i]
  if(!number(i,2)||!node)return
  v.route=i
  if(node.battle)return {battle:true}
  return advance(v,node)
}
// 旧航图与战斗预览可仅指定出发位置和初始祝福。持久存档另行核验航程。
export function legacyVoyage({step,seed,bless},s){
  const v={...previewVoyage(s,0,0,step?-1:0),seed,step,bless:[...bless]}
  if(step){v.old=step;v.oldCount=bless.length}
  return v
}
export function readVoyage(raw,s){
  const {step,route,seed,bless}=raw
  ensure(unlocked(s,'travel')&&number(seed,1e13)&&number(route,2)&&number(step,7)&&Array.isArray(bless)&&bless.length<=10&&bless.every(n=>number(n,8)))
  if(raw.sea==null){
    // 旧版航图只有当前站和祝福，保留已有进度并从所在站重新分岔。
    ensure(step<=5&&bless.length<=step)
    return legacyVoyage(raw,s)
  }
  const {sea,hull,origin,trace,old=0,oldCount=0,order=old?-1:0}=raw
  ensure(old?order===-1:number(order,ORDERS.length-1))
  ensure(number(sea,2)&&canSail(s,sea)&&number(hull,2)&&FLEET[hull].trips<=s.tripsDone)
  ensure(number(origin,s.stage)&&origin>=SEAS[sea].stage&&step<SEAS[sea].stops)
  ensure(number(old,step)&&number(oldCount,old)&&(!old||sea===0&&old<=5)&&Array.isArray(trace)&&trace.length===step-old)
  const v={sea,hull,order,origin,seed,step:old,route:0,trace:[],bless:[]}
  if(old){
    v.old=old;v.oldCount=oldCount
    v.bless=bless.slice(0,oldCount)
  }
  const rows=chartRows(v)
  for(const id of trace){
    const pick=choices(v,rows).find(c=>c.id===id)
    ensure(pick&&pick.type!=='boss')
    advance(v,pick)
  }
  ensure(JSON.stringify(v.bless)===JSON.stringify(bless)&&choices(v,rows)[route])
  v.route=route
  return v
}
export const battleRank=(v,node)=>Math.max(1,v.origin-3+node.row)
export function holdLoot(v,boxes=cargo(v)){
  const n=v.origin-3+SEAS[v.sea].stops-1
  const job=orderStatus(v,v.order,boxes)
  return merge(mul({gem:120,book:9,star:14,ticket:2,coin:600*n},SEAS[v.sea].bonus),mul({ore:4,scale:2,star:1},boxes),job?.done?job.prize:{})
}
export function combatInfo(v,node){
  const sea=SEAS[v.sea],elite=node.type==='elite',boss=node.type==='boss'
  const area=CHAPTERS[v.sea]
  return {n:battleRank(v,node),area,weather:boss?sea.weather:elite?4:null,leader:boss?sea.leader:elite?14:area.boss,strength:sea.threat*(elite?1.3:1)}
}
export function outfit(b,v,node){
  const stat=combatInfo(v,node)
  b.voyage={v,id:node.id}
  b.spec.area=stat.area
  b.spec.leader=stat.leader
  b.spec.foes=stat.area.foes
  b.field=b.spec.field=stat.area.field
  if(stat.weather!=null)b.weather=stat.weather
  b.spec.hp=Math.round(b.spec.hp*stat.strength)
  b.spec.atk=Math.round(b.spec.atk*stat.strength)
  const powers=resonance(v).map((rank,i)=>SCHOOLS[i].amount[rank]/100)
  if(v.hull===0)b.rage=Math.min(b.rageCap,b.rage+25)
  for(const u of b.fronts[0]){
    u.atk=Math.round(u.atk*(1+powers[0]))
    const ward=powers[1]+(v.hull===1?.18:0)
    if(ward)b.shield(u,ward)
    const reduce=(1-powers[2])*(v.hull===2?.9:1)
    u.skillCD*=reduce;u.skillMax*=reduce
  }
}
export function validArrival(s,b){
  const t=b.voyage,v=s.travel
  return t&&t.v===v&&choices(v)[v.route]?.id===t.id
}
export function finishVoyage(s,b){
  const v=s.travel,node=choices(v)[v.route]
  if(node.type==='boss'){
    const boxes=cargo(v),items=holdLoot(v,boxes),order=orderStatus(v,v.order,boxes)
    s.travel=null;bump(s,'trips');s.tripsDone++
    return {items,xp:130,glory:90,extra:SEAS[v.sea].name+' · 护送 '+boxes+' 箱返航'+(order?' · '+order.name+(order.done?'达成':'未达成'):'')}
  }
  const chosen=advance(v,node)
  const elite=node.type==='elite'
  return {items:mul({ore:6,coin:120*b.n},elite?2:1),xp:elite?52:32,glory:elite?24:15,
    extra:(chosen.bless!=null?'领悟 '+BLESS[chosen.bless][0]+' · ':'')+'入舱 '+(chosen.cargo+(chosen.extra||0))+' 箱'}
}
