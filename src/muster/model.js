import {TROOPS,TACTICS} from '../content.js'
import * as W from '../world.js'
import {Battle,weatherId} from '../battle.js'
import {advanceEvent} from '../ops.js'

// 权重只分给已解锁的兵种。整数名额按最大余数法分配，余数相同时保留兵种顺序。
export const ORDERS=[
  {name:'坚守',pic:'shield',formation:0,weights:[9,6,1,2,1,1],tip:'盾卫护住近身友军，射手清理飞行目标。'},
  {name:'突袭',pic:'swords',formation:1,weights:[4,4,7,1,1,3],tip:'骑兵首击造成三倍伤害，优先冲击远程。'},
  {name:'齐射',pic:'feather',formation:2,weights:[6,6,1,4,2,1],tip:'射手压制飞行目标，法师溅射密集敌群。'},
  {name:'破甲',pic:'ore',formation:1,weights:[6,2,1,1,9,1],tip:'弩手无视护甲，优先集火首领。'}
]
export function preferredOrder(s){
  const weather=weatherId('story',s.stage+1)
  if(s.stage>=TROOPS[4].gate&&(weather===3||W.stageInfo(s.stage+1).boss))return 3
  if(weather===1)return 2
  if(weather===4||s.stage<TROOPS[2].gate)return 0
  return 1
}
export function orderFor(s,i){
  const order=ORDERS[i]
  if(!order)return null
  const cap=W.teamCap(s),weights=order.weights.map((v,j)=>s.stage>=TROOPS[j].gate?v:0)
  const total=W.sum(weights),army=weights.map(n=>Math.floor(n*cap/total))
  const priority=weights.map((n,i)=>({i,remainder:n*cap%total})).sort((a,b)=>b.remainder-a.remainder||a.i-b.i)
  const extra=cap-W.sum(army)
  for(let j=0;j<extra;j++)army[priority[j].i]++
  return {army,formation:order.formation}
}

// 按实际遣返、训练差额结算，允许使用本次遣返的物资。仅重编入伍者计入训练进度。
export function quoteOrder(s,draft){
  if(!draft||!Number.isInteger(draft.formation)||!TACTICS[draft.formation])return null
  const {army,formation}=draft
  if(!Array.isArray(army)||army.length!==TROOPS.length||TROOPS.some(({gate},j)=>
    !Number.isSafeInteger(army[j])||army[j]<0||(s.stage<gate&&army[j]>0))||W.sum(army)>W.teamCap(s))return null
  const diff=army.map((n,j)=>n-s.army[j])
  const trained=W.sum(diff.filter(n=>n>0)),retired=W.sum(diff.map(n=>Math.max(0,-n)))
  const balance=W.merge(...TROOPS.map((t,j)=>W.mul(t.cost,-diff[j])))
  const cost={},refund={}
  for(const [k,n] of Object.entries(balance)){
    if(n>0)refund[k]=n
    if(n<0)cost[k]=-n
  }
  const changed=!!(trained||retired||formation!==s.formation)
  return {diff,trained,retired,cost,refund,balance,changed,affordable:W.can(s,cost)}
}
export function applyOrder(s,draft){
  const q=quoteOrder(s,draft)
  if(!q?.changed||!q.affordable)return false
  W.award(s,q.balance)
  s.army=draft.army.slice()
  s.formation=draft.formation
  if(q.trained){
    W.bump(s,'trained',q.trained)
    advanceEvent(s,'trained',q.trained)
  }
  return true
}

// 读取战斗引擎的初始位置，不自行模拟阵型、站位和公会加成。
export function sandbox(s,draft={}){
  const player={...W.lineup(s),...draft}
  const battle=new Battle({player,n:s.stage+1})
  const units=battle.fronts[0],front=units.filter(u=>u.range<100).length
  return {units,front,back:units.length-front,weather:battle.weather,power:W.power(player),
    hp:W.sum(units.map(u=>u.hp)),dps:Math.round(W.sum(units.map(u=>u.atk/u.rate)))}
}
