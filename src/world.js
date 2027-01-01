import {BASE_FIRE,fireCap,freshHarbor,replenish} from './harbor/progress.js'
import {freshWatch} from './watch/progress.js'
import {freshRampart} from './rampart/progress.js'
import {blankHunt} from './hunt/progress.js'
import {freshRace,syncRace} from './race/progress.js'
import {freshSky} from './sky/chart.js'
import {freshBond} from './dragon-bond.js'
import {freshRift,syncRift,CONSTELLATIONS} from './rifts.js'
import {createChronicle,crestSlots,markMilestone} from './chronicle.js'
import {ITEMS, HEROES, TROOPS, DRAGONS, QUESTS, DAILIES, GEAR, TECH, PACKS, PERKS, LOGIN, EXCHANGE, FEATURES, CHAPTERS, STAGE_NAMES} from './content.js'

export const DAY = 86_400_000
export const dayOf = t=>Math.floor((t+8*3600_000)/DAY)
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const sum=a=>a.reduce((s,n)=>s+n,0)
export const zeros=n=>Array(n).fill(0)
export const arr=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
export const mul=(obj,n)=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,Math.floor(v*n)]))
export const merge=(...list)=>list.reduce((a,b)=>{
  for(const [k,v] of Object.entries(b))a[k]=(a[k]||0)+v
  return a
},{})
export const level=s=>Math.min(999,1+Math.floor((Math.sqrt(6400+40*s.xp)-80)/20))
export const xpAt=l=>10*(l-1)*(l+7)
export const vip=s=>PERKS.findLastIndex(n=>s.pay>=n)
export const unlocked=(s,k)=>s.stage>=(FEATURES[k]?.[0]??0)
export const stageInfo=n=>{
  const chapter=CHAPTERS[Math.floor((n-1)/20)%CHAPTERS.length]
  const round=Math.floor((n-1)/(CHAPTERS.length*20))+1
  const pos=(n-1)%20+1
  return {n,chapter,pos,round,tag:Math.ceil(n/20)+'-'+pos,name:STAGE_NAMES[pos-1],boss:pos%5===0,elite:pos%20===0}
}
export const stageTag=n=>stageInfo(Math.max(1,n)).tag
export const count=(s,k)=>s.stats[k]??s[k]??0
export const slots=s=>s.stage>=4?3:2
export const teamCap=s=>Math.min(36,8+2*s.keep)
export const troopCount=s=>sum(s.army)
export const heroCap=s=>Math.min(999,5+s.keep*5)
export const maxKeep=s=>Math.min(200,Math.max(2,2+Math.floor(s.stage/2),Math.ceil(level(s)/2)))
export const charLevel=s=>Math.max(...s.heroes)
export const trackLevel=s=>Math.floor(s.glory/100)
export const formation=s=>s.formation
export const can=(s,cost)=>Object.entries(cost).every(([k,v])=>Number.isFinite(v)&&v>=0&&s.bag[k]>=v)
export function award(s,items){
  for(const [k,n] of Object.entries(items)){
    if(!(k in ITEMS)||!Number.isFinite(n))throw Error('无效资源 '+k)
    s.bag[k]=clamp(s.bag[k]+Math.floor(n),0,9_999_999_999_999)
    if(k==='firepot'&&s.bag.firepot>=fireCap(s))s.harbor.progress=0
  }
  return items
}
export const spend=(s,cost)=>{
  if(!can(s,cost))return false
  award(s,mul(cost,-1))
  return true
}
export function bump(s,k,n=1){
  s.stats[k]=(s.stats[k]||0)+n
  s.today[k]=(s.today[k]||0)+n
}
function freshDay(day){return {day,tea:0,burns:0,fusions:0,watch:0,taps:0,trained:0,kills:0,wins:0,duels:0,raids:0,rush:0,trips:0,points:0,claims:[],free:false,login:false,sweeps:0,solo:0}}
export function createWorld(now=Date.now()){
  const day=dayOf(now)
  return {
    version:1, name:'风铃领主', avatar:0, created:now, clock:now, lastAuto:now, lastLogin:day,
    harbor:freshHarbor(),chronicle:createChronicle(),bond:freshBond(),sky:freshSky(),hunt:blankHunt(),rampart:freshRampart(),watch:freshWatch(),race:freshRace(day),rift:freshRift(day),bag:{firepot:BASE_FIRE,elixir:3,coin:1250,wood:640,food:920,gem:160,ore:0,scale:0,seal:0,book:0,feather:5,star:0,ticket:1},
    xp:0,keep:1,stage:0,tower:0,mission:0,stats:{},heroes:[1,...zeros(8)],team:[0],stars:zeros(9),
    army:[3,2,0,0,0,0],trained:zeros(6),formation:0,gear:zeros(4),tech:zeros(4),dragons:[1,0,0],dragon:0,
    farm:1,mine:1,auto:false,questClaim:[],loginDays:0,today:freshDay(day),monthEnd:0,monthPaid:0,
    purchased:[],pay:0,bundles:{},purchases:[],fund:0,glory:0,passFree:0,passPaid:0,vipClaim:0,
    event:{},badges:[],codex:zeros(16),tripsDone:0,travel:null,records:[],bestBoss:0,bestRush:0,
    settings:{music:.24,sound:.46,muted:false,lowMotion:false,autoSkill:true,speed:1,chain:false},
    arena:{wins:0,defeats:0,rank:1000,history:[],refresh:0},
    presets:[null,null,null],receipts:[]
  }
}
export const buff=s=>1+vip(s)*.045
export function harvestYield(s,key='plain'){
  const factor=(1+.19*(s.keep-1)+.04*(level(s)-1))*(1+s.tech[0]*.1)*buff(s)
  const m=1+.24*(s.mine-1),f=1+.24*(s.farm-1)
  if(key==='mine')return mul({coin:36*m,wood:4},factor)
  if(key==='farm')return mul({food:35*f,wood:10*f},factor)
  if(key==='wood')return mul({wood:32*f,food:6*f},factor)
  return mul({coin:13*m,food:14*f,wood:10*f},factor)
}
export function harvest(s,key='plain',n=1){
  if(!Number.isSafeInteger(n)||n<=0||s.bag.firepot<n||!['plain','wood','farm','mine'].includes(key))return null
  s.bag.firepot-=n
  s.xp+=2*Math.max(0,Math.min(n,60-s.today.taps))
  bump(s,'taps',n)
  return award(s,mul(harvestYield(s,key),n))
}
export const rate=s=>mul(harvestYield(s),.28)
export function tick(s,now=Date.now()){
  now=Math.max(s.clock,now)
  const day=dayOf(now)
  const changed=day>s.today.day
  if(changed){s.today=freshDay(day);syncRift(s);syncRace(s)}
  const delta=now-s.clock
  s.clock=now
  const fire=replenish(s,delta)
  const seconds=Math.floor((now-s.lastAuto)/1000)
  const elapsed=Math.min(43200,Math.max(0,seconds))
  let items={}
  if(seconds>0){
    s.lastAuto=now-(now-s.lastAuto)%1000
    if(s.auto && s.purchased.includes('auto'))items=award(s,mul(rate(s),elapsed))
  }
  const upto=Math.min(day,s.monthEnd-1)
  const days=Math.max(0,upto-s.monthPaid)
  if(days){
    s.monthPaid=upto
    items=merge(items,award(s,{gem:days*100}))
  }
  return {changed,elapsed,delta,items,days,fire}
}
export function mission(s){
  const i=s.mission, target=(i-QUESTS.length+4)*5
  const [name,k,total,go,reward]=QUESTS[i]||['通关 '+stageTag(target),'stage',target,'story',{gem:90,ticket:2,ore:15+target}]
  let current={gear:sum(s.gear),heroLv:charLevel(s),dragonLv:Math.max(...s.dragons),recruited:s.heroes.filter(Boolean).length,trained:s.stats.trained||0}[k]??count(s,k)
  const gate=FEATURES[go]?.[0]||0,locked=gate>s.stage&&current<total
  return {name,k,total,go:locked?'story':go,reward:{...reward,firepot:4},current:Math.min(total,current),ready:current>=total,locked,gate,target:go}
}
export const dailyChest=Object.freeze({gem:120,ticket:2,book:4,firepot:20})
export const chestReady=s=>s.today.claims.length>=4&&!s.today.chest
export const readyDaily=(s,i)=>!s.today.claims.includes(i)&&(s.today[DAILIES[i][1]]||0)>=DAILIES[i][2]
export function claim(s,what,i){
  let reward
  switch(what){
    case 'mission':{
      const q=mission(s)
      if(!q.ready)return
      reward=q.reward
      s.mission++;s.xp+=40;s.glory+=30
      break
    }
    case 'daily':
      if(!DAILIES[i]||!readyDaily(s,i))return
      reward=DAILIES[i][4];s.today.claims.push(i);s.glory+=25;s.xp+=20
      break
    case 'chest':
      if(!chestReady(s))return
      reward={...dailyChest};s.today.chest=true;s.glory+=100
      break
    case 'login':
      if(s.today.login)return
      s.today.login=true
      reward=LOGIN[s.loginDays%7];s.loginDays++;s.glory+=30
      break
    case 'fund':{
      if(!s.purchased.includes('fund'))return
      const n=Math.min(20,Math.floor(s.keep/2))
      if(n<=s.fund)return
      reward={gem:300*(n-s.fund)};s.fund=n
      break
    }
    case 'vip':{
      if(vip(s)<=s.vipClaim)return
      reward=mul({ticket:2,ore:20,gem:100},vip(s)-s.vipClaim);s.vipClaim=vip(s)
      break
    }
    case 'pass':{
      let n=trackLevel(s)
      const a=n-s.passFree,b=s.purchased.includes('pass')?n-s.passPaid:0
      if(a<=0&&b<=0)return
      reward=merge(a?mul({coin:650,ore:4},a):{},b?mul({gem:75,ticket:1,star:4},b):{})
      s.passFree=n;if(b)s.passPaid=n
      break
    }
    case 'codex':
      if(!Number.isInteger(i)||i<0||i>=16||!s.codex[i]||s.questClaim.includes(i))return
      s.questClaim.push(i);reward={gem:30,star:2}
      break
    default:return
  }
  award(s,reward)
  return what==='chest'?{...reward,...markMilestone(s,'daily')}:reward
}
export function packStatus(s,p){
  if(p.once&&s.purchased.includes(p.id))return '已拥有'
  if(p.days&&s.monthEnd>s.today.day)return '余 '+(s.monthEnd-s.today.day)+' 天'
  if(p.daily&&s.today.free)return '已领取'
  return ''
}
export function packContents(s,p){
  let r=p.rewards
  if(p.tab===2&&!s.bundles[p.id])r=mul(r,2)
  if(p.id==='first'&&s.heroes[2])r=merge(r,{star:30})
  if(p.id==='month')r=merge(r,{gem:100})
  return r
}
// 仅发放体验权益，不包含任何真实订单或支付 SDK。
export function purchase(s,id){
  const p=PACKS.find(g=>g.id===id)
  if(!p||packStatus(s,p))return
  const items=packContents(s,p)
  let hero=false
  if(id==='first'&&!s.heroes[2]){
    s.heroes[2]=1
    if(s.team.length<slots(s))s.team.push(2)
    hero=true
  }
  if(id==='month'){s.monthEnd=s.today.day+30;s.monthPaid=s.today.day}
  if(id==='auto'){s.auto=true;s.lastAuto=s.clock}
  if(p.once)s.purchased.push(id)
  if(p.daily)s.today.free=true
  const before=vip(s)
  s.pay+=p.price
  s.bundles[id]=(s.bundles[id]||0)+1
  s.purchases.unshift({id,at:s.clock,items,hero})
  s.purchases.length=Math.min(40,s.purchases.length)
  return {items:award(s,items),hero,up:vip(s)>before}
}
export function exchange(s,i,n=1){
  if(!EXCHANGE[i]||![1,5,10].includes(n))return
  const [,k,value,cur,cost]=EXCHANGE[i]
  if(!spend(s,{[cur]:n*cost}))return
  return award(s,{[k]:n*value})
}
export function upgradeInfo(s,kind,i=0){
  const lv=s[kind]?.[i]??s[kind]
  let cost={},max=1,open=true,desc=''
  const l=lv||0
  const base=Math.ceil(l**1.62)
  switch(kind){
    case 'keep':
      cost=mul({wood:330,coin:440,food:190},Math.max(1,Math.round(l**1.45)))
      max=maxKeep(s);desc='解锁更高养成上限，采集和全军属性提升。';break
    case 'farm':case 'mine':
      cost=mul({wood:90,coin:130},base);max=s.keep*3;desc='基础产量 +24%';break
    case 'heroes':
      open=!!lv;cost={coin:Math.floor(85+31*l**1.36),food:Math.floor(29*l**1.24)}
      max=heroCap(s);desc='生命与攻击同步提高';break
    case 'stars':
      open=!!s.heroes[i];cost={star:8+8*l,ticket:1+Math.floor(l/2)}
      max=10;desc='每星基础生命与攻击 +30%';break
    case 'trained':
      open=s.stage>=TROOPS[i].gate;cost={coin:145*(1+base),wood:85*(1+base)}
      max=s.keep*3;desc='本兵种基础生命和攻击 +28%';break
    case 'gear':
      open=unlocked(s,'forge');cost={ore:3+Math.floor(l*1.6),coin:250+base*60};max=Math.min(300,s.keep*4)
      desc=GEAR[i][2]+' +'+[10.5,11.5,(110*23/((23+l)*(24+l))).toFixed(2),(85*35/((35+l)*(36+l))).toFixed(2)][i]+'%';break
    case 'tech':
      open=unlocked(s,'research');cost={book:3+l*2,coin:650+base*150};max=Math.min(100,s.keep*3)
      desc=TECH[i][2]+' +'+[10,17,22,10][i]+'%';break
    case 'dragons':
      open=unlocked(s,'dragon')&&s.stage>=DRAGONS[i].gate;cost={scale:l?5+l*2:40,coin:500+base*94}
      max=heroCap(s);desc=l?'龙息增强，生命与攻击提高':'唤醒并可出战';break
    default:throw Error('未知养成项目')
  }
  return {cost,lv,max,desc,open,available:open&&lv<max&&can(s,cost)}
}
export function upgrade(s,kind,i=0,n=1){
  let done=0
  for(let j=0;j<Math.min(n,50);j++){
    const info=upgradeInfo(s,kind,i)
    if(!info.available||!spend(s,info.cost))break
    if(Array.isArray(s[kind]))s[kind][i]++
    else s[kind]++
    done++;s.xp+=kind==='keep'?60:5
  }
  return done
}
export function hire(s,i){
  const hero=HEROES[i]
  if(!hero||s.heroes[i]||s.stage<hero.gate||!spend(s,{ticket:hero.cost}))return false
  s.heroes[i]=1
  if(s.team.length<slots(s))s.team.push(i)
  return true
}
export function toggleHero(s,i){
  if(!s.heroes[i])return false
  if(s.team.includes(i)){
    if(s.team.length===1)return false
    s.team=s.team.filter(v=>v!==i)
  }else if(s.team.length>=slots(s))return false
  else s.team.push(i)
  return true
}
export function train(s,i,n){
  const unit=TROOPS[i]
  if(!unit||s.stage<unit.gate||!Number.isInteger(n)||!n)return false
  if(n<0){
    if(s.army[i]+n<0)return false
    award(s,mul(unit.cost,-n));s.army[i]+=n
    return true
  }
  if(n+troopCount(s)>teamCap(s)||!spend(s,mul(unit.cost,n)))return false
  s.army[i]+=n;bump(s,'trained',n)
  return true
}
export function swapPreset(s,i){
  const p=s.presets[i]
  if(!p)return false
  const balance=merge(...TROOPS.map((v,j)=>mul(v.cost,s.army[j]-p.army[j])))
  if(Object.entries(balance).some(([k,v])=>s.bag[k]+v<0))return false
  award(s,balance);s.team=p.team.slice();s.army=p.army.slice();s.formation=p.formation;s.dragon=p.dragon
  return true
}
export function savePreset(s,i){
  s.presets[i]={team:s.team.slice(),army:s.army.slice(),formation:s.formation,dragon:s.dragon}
}

export function lineup(s){
  const crest=crestSlots(s)
  s.rift.stars.forEach((points,i)=>{crest[CONSTELLATIONS[i][1]]+=points*CONSTELLATIONS[i][3]})
  return {name:s.name,avatar:s.avatar,team:[...s.team],army:[...s.army],formation:s.formation,dragon:unlocked(s,'dragon')?s.dragon:-1,
    heroes:[...s.heroes],stars:[...s.stars],dragons:[...s.dragons],trained:[...s.trained],gear:[...s.gear],tech:[...s.tech],keep:s.keep,bonus:buff(s)+(s.guildBonus||0),crest,constellation:s.rift.stars.slice()}
}
export function fighterStats(p,type,id){
  const hero=type==='h',dragon=type==='d'
  const base=hero?HEROES[id]:dragon?{hp:480,atk:52,armor:.18,rate:1.15,range:167,speed:83,pic:'u'+(6+id),name:DRAGONS[id].name}:TROOPS[id]
  // 属性按初始值线性累加。等级、王城、装备、星级之间不连续相乘。
  const rank=hero?.19*(p.heroes[id]-1)+.30*p.stars[id]:dragon?.20*(p.dragons[id]-1)+.22*p.tech[2]:.28*p.trained[id]+.17*p.tech[1]
  const z=p.crest||{攻击:0,生命:0,暴击:0,攻速:0,技能:0}
  const boost=1+rank+.115*(p.keep-1)
  const hp=Math.round(base.hp*(boost+.115*p.gear[1]+z.生命)*p.bonus*(p.formation===1?.92:!hero&&!dragon&&p.formation===0?1.15:1))
  const atk=Math.round(base.atk*(boost+.105*p.gear[0]+z.攻击)*p.bonus*(p.formation===1?1.16:1))
  const speed=p.formation===2?1.18:1
  return {...base,id,type,hp,atk,armor:base.armor+(p.formation===0&&base.range<100?.08:0),rate:base.rate/(1+z.攻速+.85*p.gear[3]/(35+p.gear[3]))/speed,speed:base.speed*speed,crit:z.暴击+(hero?.14:.08)+(p.formation===2?.05:0),spell:1+z.技能+1.1*p.gear[2]/(23+p.gear[2])}
}
export function fighters(p){
  return [...p.team.map(id=>fighterStats(p,'h',id)),...p.army.flatMap((n,id)=>arr(n,()=>fighterStats(p,'u',id))),...(p.dragon>=0?[fighterStats(p,'d',p.dragon)]:[])]
}
export const scoreUnit=u=>Math.round((u.hp/(1-u.armor)*.42+u.atk/u.rate*4.4)*(u.type==='h'?1.18+.21*u.spell:u.type==='d'?1.12+.22*u.spell:1)*(1+u.crit))
export const power=p=>sum(fighters(p).map(scoreUnit))
export const force=s=>power(lineup(s))

export function prize(n,first=true,tech=0){
  const special=n%5===0
  const factor=(first?1:.34)*(special?1.48:1)*(1+.1*tech)
  const res=mul({coin:430+95*n+4*n*n,food:260+55*n+2*n*n,wood:200+45*n+1.5*n*n},factor)
  if(n>=3)res.ore=first?3+Math.floor(n/5):1+Math.floor(n/12)
  if(n>=5)res.scale=first?3+Math.floor(n/4):1+Math.floor(n/10)
  if(first){
    if(special)res.elixir=3+Math.floor(n/10)
    res.firepot=special?15:4
    res.gem=special?95:18
    if(n%2===0||special)res.ticket=special?2:1
    if(special)res.star=8+Math.floor(n/10)
    if(n>=10)res.book=2+Math.floor(n/15)
    if(n%3===0)res.feather=1
  }
  return res
}
export function sweep(s,n=1){
  if(!s.stage||![1,5].includes(n)||s.bag.feather<n)return
  s.bag.feather-=n;s.today.sweeps+=n;s.xp+=n*18
  return award(s,mul(prize(s.stage,false,s.tech[3]),n))
}
