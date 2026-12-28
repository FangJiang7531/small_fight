import {activeSeal} from './war-art.js'
import {dragonBond,finishBond} from './dragon-bond.js'
import {portal,finishRift} from './rifts.js'
import {markMilestone,progressForge,nextForge} from './chronicle.js'
import {Battle,randomStream} from './battle.js'
import {TROOPS,HEROES,FEATURES,DRAGONS} from './content.js'
import {clamp,stageInfo,lineup,award,bump,level,prize,mul,merge,sum,arr,zeros,unlocked,slots} from './world.js'
import {cleanName} from './save.js'

export const MODE_NAMES={rift:'星门裂隙',story:'主线战役',tower:'无尽之塔',raid:'讨伐首领',rush:'守卫矿车',travel:'云海远航',arena:'竞技场'}
export const RULES={
  tower:'连续守住五波，途中两次选择临时祝福。每层首胜得星砂和精铁。',
  raid:'在 45 秒内对深渊龙王造成尽可能多的伤害。每日前三次按伤害结算，之后可继续练习。',
  rush:'八波敌军冲击后方矿车。击破敌人越多，收获越多。每日前三场有奖励。',
  travel:'航行六站，选择补给、祝福或战斗路线。航程中所有祝福叠加，终点击败守卫领取宝藏。',
  arena:'双方自动交战，无法手动施法。可练习、交换阵容码，也可在同一服务器登记防守阵容与真人切磋。'
}
export function embark(s){
  if(!unlocked(s,'travel')||s.travel)return false
  s.travel={step:0,route:0,seed:s.today.day*17+s.tripsDone%1000,bless:[]}
  return true
}
export function routes(s){
  const v=s.travel
  if(!v)return []
  const rng=randomStream(v.seed+v.step*347)
  const ids=arr(9,i=>i)
  const pick=()=>ids.splice(Math.floor(rng()*ids.length),1)[0]
  if(v.step===5)return [{type:'boss',label:'风暴之眼',icon:'m15',desc:'跨越最后一场战斗，带回宝藏。'}]
  const paths=[
    {type:'fight',label:'夺回哨所',icon:'swords',desc:'击败守军并获得强化。',bless:pick()},
    {type:'bless',label:'风之圣坛',icon:'feather',desc:'获取一项航程祝福。',bless:pick()},
    {type:'cache',label:'废弃货舱',icon:'chest',desc:'取回 600 辉露和 4 精铁。'}
  ]
  return v.step===2||v.step===4?[paths[0],{...paths[0],icon:'m7',label:'古堡秘径',bless:pick()}]:[paths[0],paths[rng()<.65?1:2]]
}
export function steer(s,i){
  const path=routes(s)[i]
  if(!path)return
  s.travel.route=i
  if(['fight','boss'].includes(path.type))return {battle:true}
  s.travel.step++
  if(path.type==='bless'){s.travel.bless.push(path.bless);return {bless:path.bless}}
  return {items:award(s,{coin:600,ore:4})}
}

export function beginBattle(s,mode='story',options={}){
  if(!MODE_NAMES[mode]||!unlocked(s,mode)||mode==='travel'&&!s.travel||mode==='arena'&&!options.opponent)return
  let n=mode==='arena'?1:Math.max(s.stage,1)
  if(mode==='story')n=options.replay?clamp(options.replay,1,s.stage||1):s.stage+1
  if(mode==='tower')n=s.tower+1
  if(mode==='travel')n=Math.max(1,s.stage-3+s.travel.step)
  const gate=mode==='rift'?portal(s,options.id??0):null
  if(mode==='rift'&&!gate)return
  const seed=gate?.seed??options.seed??(s.today.day+13*n+117*(s.stats.battles||0))
  const personal=mode!=='arena'&&!options.player&&!options.replayOnly
  const b=new Battle({mode,n,player:options.player||lineup(s),opponent:options.opponent,seed,
    seal:personal?activeSeal(s.chronicle):0,portal:gate,bond:personal?dragonBond(s,s.dragon):null,
    auto:s.settings.autoSkill,view:options.view,bless:mode==='travel'?s.travel.bless:[]})
  b.replayOnly=!!options.replayOnly
  b.source=options.source||'practice';b.rival=options.opponent?.name
  b.oldPower=options.oldPower
  return b
}
export function settle(s,b){
  if(!b||b.replayOnly||b.won===null||b.settled)return
  b.settled=true
  const mode=b.mode,win=b.won,n=b.n
  const old=level(s),count=s.stage,first=mode==='story'&&n===s.stage+1&&win
  const newFloor=mode==='tower'&&win&&n===s.tower+1
  let items={},xp=0,glory=0,unlocks=[],extra='',paid=true
  const result={mode,n,win,kills:b.kills,time:Math.floor(b.clock),dmg:b.damage,at:s.clock}
  s.records.unshift(result);s.records=s.records.slice(0,20)
  bump(s,'battles')
  if(mode!=='arena'){
    bump(s,'kills',b.kills)
    b.slain.forEach((v,i)=>s.codex[i]+=v)
  }
  if(win)bump(s,'wins')
  if(mode==='story'){
    if(first){
      s.stage=n
      unlocks=Object.entries(FEATURES).filter(([,f])=>f[0]===n).map(([,f])=>f[1])
      unlocks.push(...TROOPS.filter(f=>f.gate===n).map(f=>f.name))
      unlocks.push(...HEROES.filter(f=>f.gate===n&&!s.heroes[f.id]).map(f=>f.name))
      if(n===4)unlocks.push('第 3 位英雄')
      if(n===60)unlocks.push('星图与烬羽之门')
      if(n===80)unlocks.push('天极之门')
      if([100,140,180].includes(n))unlocks.push('新裂隙契约')
      if(n===20||n%20===0)extra='新区域 · '+stageInfo(n+1).chapter.name
    }
    items=win?prize(n,first,s.tech[3]):{coin:Math.min(300,b.kills*4)}
    xp=first?85+7*n:win?25:5;glory=first?48:win?15:0
  }else if(mode==='tower'){
    if(newFloor){
      s.tower=n
      items={star:7+n,ore:10+n*2,coin:650+270*n,gem:n%5===0?180:50,book:3+Math.floor(n/3)}
    }
    xp=win?90:5;glory=win?65:0
  }else if(mode==='raid'){
    paid=s.today.raids<3;bump(s,'raids')
    s.bestBoss=Math.max(s.bestBoss,b.bossDamage)
    const grade=Math.min(10,Math.ceil(10*b.bossDamage/b.boss.max))
    extra='造成伤害 '+b.bossDamage+' · 评级 '+grade+'/10'
    if(paid){
      items={scale:8+grade*5,coin:500+n*120,gem:grade*10,star:grade}
      xp=60;glory=32
    }
  }else if(mode==='rush'){
    paid=s.today.rush<3;bump(s,'rush')
    s.bestRush=Math.max(s.bestRush,b.kills)
    if(paid){
      items=mul({coin:10+n,wood:7+n,food:9+n},b.kills)
      if(win)items.feather=2
      xp=40;glory=32
    }
  }else if(mode==='travel'&&win&&s.travel){
    const route=routes(s)[s.travel.route]
    if(route?.type==='boss'){
      items={gem:120,book:9,star:14,ticket:2,coin:600*n};extra='成功返航，收回浮岛秘宝'
      s.travel=null;bump(s,'trips');s.tripsDone++
      xp=130;glory=90
    }else if(route?.type==='fight'){
      s.travel.bless.push(route.bless)
      s.travel.step++;items={ore:6,coin:120*n};xp=32;glory=15
    }
  }else if(mode==='rift'){
    const r=finishRift(s,b)
    extra=win?'星核 '+b.captures+' · 获得 '+r.stars+' 星 · '+r.reason:r.reason
    if(r.gain>0){
      items=mul({gem:45,book:6,elixir:4,star:10},r.gain)
      xp=100*r.gain;glory=45*r.gain
    }
  }else if(mode==='arena'){
    paid=s.today.duels<5
    bump(s,'duels')
    s.arena[win?'wins':'defeats']++
    if(paid){
      items={seal:win?25:10,gem:win?20:10}
      s.arena.rank=Math.max(0,s.arena.rank+(win?24:-10))
      xp=win?55:25;glory=win?40:18
    }
    s.arena.history.unshift({name:b.rival,win,source:b.source,at:s.clock})
    s.arena.history=s.arena.history.slice(0,20)
    extra=b.source==='online'?'同服切磋':b.source==='share'?'好友切磋':'训练演习'
  }
  if(!paid)extra+=' · 今日奖励已领完'
  s.xp+=xp;s.glory+=glory
  if(level(s)>old)items=merge(items,mul({gem:40,coin:500,feather:1},level(s)-old))
  award(s,items)
  const forged=first?nextForge(s):null
  if(first){progressForge(s,5);Object.assign(items,markMilestone(s,'stage'))}
  if(newFloor)Object.assign(items,markMilestone(s,'tower'))
  const bond=finishBond(s,b,first,newFloor,paid)
  return {...result,old,count,xp,glory,unlocks,extra,items,first,paid,forged,bond,level:level(s),report:b.report()}
}

// 竞技以队伍配置和战术决定胜负，线上不接受客户端自报的属性、战力或胜负。
export function validateSquad(x){
  if(!x||typeof x!=='object')return null
  const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max
  const {name,avatar,team,army,formation,dragon}=x
  if(!cleanName(name)||!int(avatar,0,8)||!int(formation,0,2)||!int(dragon,-1,2))return null
  if(!Array.isArray(team)||!int(team.length,1,3)||new Set(team).size!==team.length||!team.every(n=>int(n,0,8)))return null
  if(!Array.isArray(army)||army.length!==6||!army.every(n=>int(n,0,36))||sum(army)>36)return null
  return {name:cleanName(name),avatar,team:team.slice(),army:army.slice(),formation,dragon}
}
export function competitive(x){
  const p=validateSquad(x)
  if(!p)throw Error('阵容无效')
  // 将双方队伍按兵种所占比例配给 18 名士兵。
  const count=sum(p.army)
  if(count>0){
    const wanted=p.army.map(n=>n*18/count)
    p.army=wanted.map(Math.floor)
    const order=arr(6,i=>i).sort((a,b)=>(wanted[b]%1)-(wanted[a]%1)||a-b)
    for(let i=0;sum(p.army)<18;i++)p.army[order[i]]++
  }else p.army=[9,9,0,0,0,0]
  return {...p,heroes:Array(9).fill(12),stars:zeros(9),trained:Array(6).fill(6),dragons:[7,7,7],keep:6,gear:[2,2,2,2],tech:zeros(4),bonus:1}
}
export function shareCode(s){
  const text=JSON.stringify(validateSquad(lineup(s)))
  return 'DW1-'+btoa(String.fromCharCode(...new TextEncoder().encode(text)))
}
export function readCode(code){
  if(typeof code!=='string'||code.length>1024||!code.startsWith('DW1-'))return null
  try{
    const raw=Uint8Array.from(atob(code.slice(4)),c=>c.charCodeAt(0))
    return validateSquad(JSON.parse(new TextDecoder().decode(raw)))
  }catch{return null}
}
const names=['松林守卫','暮色骑团','蓝羽先锋','黑岩旅团','逐风猎手','银月哨兵','晴空之翼','珊瑚远征军','铁壁勇士','赤焰小队']
export function practice(s,i){
  const index=(s.arena.refresh*3+i)%names.length
  const rng=randomStream(75*index+s.today.day+313*s.arena.refresh)
  const team=arr(HEROES.length,i=>i)
  const active=arr(Math.max(1,Math.min(3,s.team.length+i-1)),()=>team.splice(Math.floor(rng()*team.length),1)[0])
  const troops=zeros(6)
  const player=lineup(s)
  const n=clamp(sum(player.army)+3*(i-1),5,36)
  const pool=TROOPS.filter(t=>t.gate<=s.stage+4)
  for(let j=0;j<n;j++)troops[Math.floor(rng()*pool.length)]++
  const q=competitive({name:names[index],team:active,army:troops,avatar:active[0],formation:index%3,dragon:i===0?-1:index%3})
  q.army=troops
  const avg=Math.max(1,Math.floor(sum(player.team.map(k=>s.heroes[k]))/s.team.length))
  q.heroes.fill(avg);q.dragons.fill(Math.max(...s.dragons))
  q.stars.fill(Math.floor(sum(s.stars)/Math.max(1,slots(s))))
  q.keep=s.keep;q.trained.fill(Math.floor(sum(s.trained)/3));q.gear=s.gear.slice();q.tech=s.tech.slice()
  q.bonus=[.80,1,1.17][i]
  return q
}
