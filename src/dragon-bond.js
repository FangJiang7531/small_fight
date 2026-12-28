import {DRAGONS} from './content.js'

// 默契只作用于玩家的冒险战斗，阵容码、同服对战和回放均沿用原技能。
export const AFFINITY=[0,3,8,15,24,36,51,69,90,114,142,174]
export const TUNES=[
  [
    ['燎原火雨','meteor','全场伤害提高至 4.5 倍攻击，继续灼烧。每击败一只，额外获得 2 点怒气。'],
    ['赤日穿云','rage','先以 2.8 倍攻击灼烧全场，再对首领或生命最高的敌人追加 9 倍攻击。']
  ],[
    ['琉璃冰牢','vortex','全场霜冻延长至 3.4 秒，首领控制时间仍缩短。全军获得 10% 护盾。'],
    ['裂晶霜刺','ice','全场冻结 1.6 秒，向生命最高的三名敌人追加 4 倍攻击的霜刺。']
  ],[
    ['千叶归春','heart','全军治疗提高至 34%，护盾提高至 18%，并驱散灼烧、冰冻和眩晕。'],
    ['蓬勃战歌','speed','恢复全军 20% 生命，获得 12% 护盾。英雄技能加快 2 秒，全军伤害提高 22% 持续 4 秒。']
  ]
]
export const TUNE_RANKS=[1,2,4]
export const freshBond=()=>({xp:[0,0,0],path:[0,0,0]})
export const affinity=xp=>AFFINITY.filter(v=>v<=xp).length
export function readBond(data,s){
  if(data===undefined)return freshBond()
  const triple=(v,max)=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=max)
  if(!triple(data?.xp,AFFINITY.at(-1))||!triple(data?.path,2)||
    data.path.some((v,i)=>TUNE_RANKS[v]>affinity(data.xp[i])||data.xp[i]&&(!s.dragons[i]||s.stage<DRAGONS[i].gate)))throw Error('龙巢默契数据无效')
  return {xp:[...data.xp],path:[...data.path]}
}
export function artOf(id,path){
  const d=DRAGONS[id]
  if(!path)return d
  const [skill,icon,desc]=TUNES[id][path-1]
  return {...d,skill,icon,desc}
}
export function dragonBond(s,id){
  if(!DRAGONS[id]||!s.dragons[id]||s.stage<DRAGONS[id].gate)return null
  const xp=s.bond.xp[id],path=s.bond.path[id],rank=affinity(xp)
  return {id,xp,path,rank,cd:11-(rank-1)*.2,spell:1+(rank-1)*.02,art:artOf(id,path)}
}
export function switchArt(s,id,path){
  const b=dragonBond(s,id)
  if(!b||!Number.isInteger(path)||!(b.rank>=TUNE_RANKS[path])||b.path===path)return false
  s.bond.path[id]=path
  return true
}
export function learn(s,id,points){
  const b=dragonBond(s,id)
  if(!b||!Number.isSafeInteger(points)||points<=0||b.xp===AFFINITY.at(-1))return
  const xp=s.bond.xp[id]=Math.min(AFFINITY.at(-1),b.xp+points)
  const rank=affinity(xp)
  const opened=TUNE_RANKS.flatMap((v,k)=>v>b.rank&&v<=rank?[artOf(id,k).skill]:[])
  return {id,gain:xp-b.xp,old:b.rank,rank,xp,opened}
}
export function bondText(r){
  return DRAGONS[r.id].name+'默契 +'+r.gain+(r.rank>r.old?'　升至 '+r.rank+' 级':'')+(r.opened.length?' · 领悟'+r.opened.join('、'):'')
}
export function finishBond(s,b,first,floor,paid){
  if(!b.bond||b.pvp||b.replayOnly||!b.won||!paid)return
  const gain=first?3:floor?2:['travel','rush','raid'].includes(b.mode)?1:0
  return learn(s,b.bond.id,gain)
}
