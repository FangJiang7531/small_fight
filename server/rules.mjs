import {DAY,dayOf} from '../src/world.js'
import {validateSquad} from '../src/modes.js'

export const ONLINE = 60 * 1000
export const DAY_CAP = { donations:3, raids:2, duels:10, pair:3 }
export const PHRASES = [
  '大家好，一起守护风铃港！','寻找公会，想一起挑战首领。','公会招募中，欢迎来共建！',
  '我的阵容已经就位，来切磋吧！','这场打得真精彩！','天塔遇到难关，试试调整阵型。',
  '今天一起讨伐深渊龙王！','公会周目标就快达成了！','补给车已到，准备开工。',
  '建议先扩建议事厅。','建议优先升级熔炉。','建议升级宝库，积攒贡献币。',
  '收到，我来支援。','谢谢大家！','祝远航顺风！','明天见！','本周接力还缺人，来追风赛一起飞！','我的周赛成绩已更新，欢迎来对飞。'
]
export const NOTICES = [
  '欢迎加入，携手建设我们的浮岛！','优先收集补给，先扩建议事厅。',
  '本周集中升级熔炉，协力击破深渊龙王。','宝库建设中，今天也请安排补给车。',
  '欢迎新手，慢慢成长，随时切磋。','周目标冲刺中，记得查收奖励邮件。'
]
export const GOALS = [
  {target:120, items:{gem:80,ore:15}},
  {target:420, items:{ticket:2,scale:24}},
  {target:900, items:{gem:260,book:12,star:16}},
  // 前三档单人可达。后续协作档给活跃的小队、中型公会和满编公会。
  {target:1800, items:{feather:8,ore:36}},
  {target:4200, items:{ticket:3,star:18}},
  {target:8400, items:{gem:280,book:18,scale:54}}
]
export const STORE = [
  {name:'招募令',pic:'ticket',items:{ticket:1},cost:60,limit:5},
  {name:'战术书',pic:'book',items:{book:8},cost:90,limit:4},
  {name:'龙鳞',pic:'scale',items:{scale:18},cost:70,limit:4},
  {name:'星砂',pic:'star',items:{star:15},cost:80,limit:4},
  {name:'风羽',pic:'feather',items:{feather:8},cost:40,limit:5},
  {name:'锻造物资',pic:'ore',items:{ore:20,coin:800},cost:45,limit:5}
]

export class ApiError extends Error {
  constructor(status,code,message){
    super(message)
    this.status=status
    this.code=code
  }
}
export function expect(ok,msg,code='INVALID',status=400){
  if(!ok)throw new ApiError(status,code,msg)
}
export function positive(n){
  expect(Number.isSafeInteger(n)&&n>0,'编号无效。')
  return n
}
export function index(list,i){
  expect(Number.isSafeInteger(i)&&i>=0&&i<list.length,'选项无效。')
  return list[i]
}
export function squadOf(raw){
  const verified=validateSquad(raw)
  expect(verified&&typeof raw.name==='string'&&raw.name.length<=64,'阵容有误，请重新设置出战英雄和兵种。','SQUAD')
  return verified
}
export function nameOf(raw){
  expect(typeof raw==='string','请填写公会名称。')
  const name=raw.normalize('NFKC').trim()
  expect(/^[\p{L}\p{N}·_-]{2,10}$/u.test(name)&&/\p{L}/u.test(name),
    '会名需 2 到 10 个字，含汉字或字母，可搭配数字、·、横杠或下划线。','NAME')
  return name
}
export function period(now){
  const day=dayOf(now)
  const local=new Date(day*DAY)
  const week=day-((day+3)%7+7)%7
  const offset=8*3600_000
  return {
    day,week,weekEnd:(week+7)*DAY-offset,season:local.toISOString().slice(0,7),
    seasonEnd:Date.UTC(local.getUTCFullYear(),local.getUTCMonth()+1,1)-offset
  }
}

export const capacity=g=>10+3*g.hall
export const pveBonus=g=>g?(g.hall+2*g.forge+g.vault)/200:0
export const guildBuildings=g=>[
  {id:'hall',name:'议事厅',pic:'crown',level:g.hall,max:10,cost:120*g.hall,
    desc:'成员上限 '+capacity(g)+' 人，升级再增 3 人，冒险加成再增 0.5%。'},
  {id:'forge',name:'熔炉',pic:'hammer',level:g.forge,max:10,cost:100*g.forge,
    desc:'公会讨伐攻防 +'+3*g.forge+'%，升级再增 3%，冒险加成再增 1%。'},
  {id:'vault',name:'宝库',pic:'chest',level:g.vault,max:10,cost:90*g.vault,
    desc:'每次公会行动加送 '+g.vault+' 贡献币，升级再增 1 枚，冒险加成再增 0.5%。'}
]
export const guildActions=g=>({
  sign:{points:20,credit:20+g.vault,treasury:30,items:{gem:30,coin:500}},
  donate:{points:25,credit:25+g.vault,treasury:40,items:{}},
  raid:{points:35,credit:35+g.vault,treasury:45,items:{scale:10,seal:8}}
})
export function bossOf(g){
  const max=130000+g.kills*50000
  return {name:'深渊龙王',pic:'m15',level:g.kills+1,hp:max-g.boss_damage,max}
}

// 积分在参赛双方间转移。防守方不会扣除本日挑战次数。
export function adjustment(a,b,win){
  const p=1/(1+10**((b-a)/400))
  const n=Math.round(24*((win?1:0)-p))
  return win?Math.min(b,Math.max(4,n)):-Math.min(a,Math.max(4,-n))
}
