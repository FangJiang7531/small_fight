import * as W from '../world.js'
import {CHAPTERS,QUESTS,FEATURES} from '../content.js'
import {skyStars} from '../sky/chart.js'

export const lampNames=['初燃','伴航','风灯','逆风','灯塔','龙息','潮汐','霞光','归港']
export const groveNames=['落港新芽','流萤初上','群星作伴','万家灯火']
export const growth=s=>Math.floor(s.harbor.lights.length/3)
export function lamps(s){
  return [
    ['点燃锻炉','采集满 5 次',s.stats.taps||0,5,'gather','消耗 1 点炉火采集，5 次后自动强化第一把剑。',{firepot:15,wood:350}],
    ['一队两翼','训练 3 名士兵',s.stats.trained||0,3,'army','盾卫站在最前面，射手在身后输出。试试兵营的一键补兵。',{food:600,ticket:1}],
    ['林间来信','招募第 2 位英雄',s.heroes.filter(Boolean).length,2,'heroes','希露在等你。用招募令邀请，她的穿林箭雨优先对付空中敌人。',{coin:800,gem:60}],
    ['重响的风铃','赢下 1-1',s.stage,1,'story','开启自动技能即可出发。想亲自施放时，等敌人靠近再点莱昂。',{firepot:20,star:6}],
    ['最高的灯','通关高塔第 1 层',s.tower,1,'tower','先通过 1-4，塔内的祝福只在本场有效，首层建议先稳住前排。',{ore:45,elixir:4}],
    ['破壳之日','将一条龙升到 2 级',Math.max(...s.dragons),2,'dragon','先通过 1-5，然后给焰翼喂龙鳞。怒气满时，它能扫过整片战场。',{scale:36,firepot:25}],
    ['风向转了','结束一次竞技演练',s.stats.duels||0,1,'arena','先通过 1-6。演练采用自动战斗，可以先调整阵型再试。',{seal:35,gem:90}],
    ['海上奇航','完成一次远航',s.tripsDone,1,'travel','通过 1-10 上船。先看连线，沿路叠祝福，打败终点守卫才算返航。',{book:24,firepot:30}],
    ['满树星火','通过风铃草原 1-20',s.stage,20,'story','第 20 关是第一章最后的守卫。全章首通还能带回一枚天穹敕印。',{star:35,gem:300,firepot:40}]
  ].map(([title,label,value,need,to,hint,reward],id)=>({id,title,label,value:Math.min(value,need),need,to,hint,reward,
    ready:value>=need,done:s.harbor.lights.includes(id)}))
}
// 三份独立印记签在各章的航海日记里。长线目标允许后来补做，不影响出征。
const sideNotes=[
  ['收回旧铜铃','对抗深渊龙王',s=>s.stats.raids||0,1,'raid','破阵初捷','在猎场赢得战斗',s=>s.hunt.clears,1,'hunt'],
  ['鲸落之信','完成翼龙竞速',s=>s.race.races,1,'race','冰下微光','点亮不同藏品',s=>s.chronicle.seen.length,5,'museum'],
  ['三道余烬','累计巡空星章',skyStars,6,'sky','龙焰相传','培养任一巨龙等级',s=>Math.max(...s.dragons),8,'dragon'],
  ['停摆的时针','高塔最高层数',s=>s.tower,10,'tower','王城钟楼','王城等级',s=>s.keep,14,'castle'],
  ['林间捷径','完成远航',s=>s.tripsDone,3,'travel','重铸军印','六件星铸的最低等级',s=>Math.min(...s.chronicle.armor),10,'kit'],
  ['飞船的主人','累计巡空星章',skyStars,20,'sky','越过极夜','点亮不同藏品',s=>s.chronicle.seen.length,10,'museum'],
  ['赤红档案','拥有不同英雄',s=>s.heroes.filter(Boolean).length,7,'heroes','炽热回声','猎场获胜次数',s=>s.hunt.clears,6,'hunt'],
  ['名刻金穹','高塔最高层数',s=>s.tower,30,'tower','天边驿站','完成飞艇派遣',s=>s.chronicle.journeys,5,'dispatch'],
  ['斥候的笔记','四门科技总等级',s=>W.sum(s.tech),25,'research','逐灯寻路','完成翼龙竞速',s=>s.race.races,10,'race'],
  ['冰壁长明','完成远航',s=>s.tripsDone,8,'travel','雪中援军','领军英雄最高等级',W.charLevel,90,'heroes'],
  ['重启机关','六件星铸的最低等级',s=>Math.min(...s.chronicle.armor),45,'kit','炉心轰鸣','累计巡空星章',skyStars,42,'sky'],
  ['越界之门','高塔最高层数',s=>s.tower,60,'tower','群星照耀','点亮不同藏品',s=>s.chronicle.seen.length,14,'museum']
]
export function logbook(s,chapter){
  if(!Number.isInteger(chapter)||chapter<0||chapter>=CHAPTERS.length)return []
  const n=chapter+1,quill=sideNotes[chapter],allowed=s.stage>=chapter*20
  const results=[
    [quill[0],quill[1],quill[2](s),quill[3],quill[4],{firepot:12+n*2,gem:40+n*10}],
    [quill[5],quill[6],quill[7](s),quill[8],quill[9],{ore:25+n*12,star:5+n*2,elixir:4+n}],
    ['港口通行章','通过 '+W.stageTag(n*20),s.stage,n*20,'story',{gem:90+n*15,book:6+n*3,ticket:3,firepot:30}]
  ]
  return results.map(([title,label,value,need,to,reward],i)=>{
    const id=chapter*3+i
    return {id,title,label,value:Math.min(need,value),need,to,reward,done:s.harbor.orders.includes(id),ready:allowed&&value>=need,allowed}
  })
}
export function journalPrize(s,type,id){
  if(!Number.isInteger(id)||id<0||!['lamp','log'].includes(type))return
  const t=type==='lamp'?lamps(s)[id]:logbook(s,Math.floor(id/3))[id%3]
  if(!t||t.done||!t.ready)return
  s.harbor[type==='lamp'?'lights':'orders'].push(t.id)
  return W.award(s,t.reward)
}
export const dailyLight=s=>lamps(s).some(t=>t.ready&&!t.done)
export const nextChapter=s=>Math.min(CHAPTERS.length-1,Math.floor(s.stage/20))
export function routeTarget(s,q){
  if(q.to==='gather')return s.bag.firepot?'go:gather':'open:furnace'
  if(q.to==='heroes'&&s.heroes.filter(Boolean).length===1)return 'hero:1'
  if(q.to==='museum'&&s.chronicle.seen.length<q.need)return 'open:vault'
  if(!W.unlocked(s,q.to))return 'open:story'
  return 'open:'+q.to
}
export function primary(s){
  const q=W.mission(s)
  if(q.ready)return ['主线奖励到了，点「领取」。','claim:mission']
  if(q.locked)return ['先通过 '+W.stageTag(q.gate)+'，解锁'+FEATURES[q.target][1]+'。','open:story']
  const steps=[
    [s.bag.firepot?'点下方铁砧，铸出第一把剑。':'炉火用完了，来喝杯热茶。',s.bag.firepot?'go:gather':'open:furnace'],
    ['兵力还不够，去军团补兵吧。','open:army'],
    ['游侠希露等着你的招募令。','hero:1'],
    ['队伍到齐，点出征迎战。','fight:story'],
    ['升级王城，增加编制和等级上限。','open:castle'],
    ['把莱昂升到 3 级，扛住前排。','hero:0'],
    ['再下一城，就能锻造全军装备。','open:story'],
    ['用精铁打造第一件全军装备。','open:forge'],
    ['登上高塔，选择战斗祝福。','open:tower'],
    ['首领来了，带上你的射手。','open:story'],
    ['焰翼苏醒了，去龙巢喂龙鳞。','open:dragon'],
    ['在竞技演练试试新阵型。','open:arena'],
    ['迎战龙王，伤害越高收获越多。','open:raid'],
    ['航路已通，先看地图再启航。','open:travel'],
    ['前往矿区，通关后接护送任务。','open:story']
  ]
  return steps[s.mission]||['下一座航标在 '+W.stageTag(q.total)+'。','open:story']
}
