// 守望者的招式按顺序推进，换阶段后牌序不重置。整场没有概率判定。
export const MASTERS=[
  {name:'苍角石卫',realm:'日晷林庭',art:'master0',arena:'sanctuary0',mark:'古木',tip:'蓄力后会重击全场。留两点龙焰，在重击前打空韧性。',voice:'太阳落山之前，谁也不能通过林庭。'},
  {name:'晶翼女皇',realm:'长夜冰阙',art:'master1',arena:'sanctuary1',mark:'霜羽',tip:'霜羽会把一路封到下回合。看清结冰位置，别丢掉进攻的机会。',voice:'我的冰翼，曾遮住整个北境的天空。'},
  {name:'灰烬铸君',realm:'赤铁熔炉',art:'master2',arena:'sanctuary2',mark:'熔岩',tip:'熔痕在下一回合爆发。击破本轮招式可以同时清除熔痕。',voice:'把你的锋刃交给火焰检验。'},
  {name:'星渊龙帝',realm:'无昼天宫',art:'master3',arena:'sanctuary3',mark:'星渊',tip:'星蚀会抽走龙焰。借护盾格挡，或在攻击前打断它。',voice:'哪一颗星，指引你来到我座前？'}
]
export const INTENTS={
  cleave:['横扫',7,'两路攻击，移到没有红线的一路。'],
  spear:['贯穿',10,'重击一路。可趁机对准弱点。'],
  rest:['聚力',0,'这回合不会攻击，下一击威力更强。'],
  slam:['撼地',15,'全场重击，格挡、破韧或使用冰龙。'],
  wall:['修复',0,'恢复韧性和少量生命，打中弱点即可打断。'],
  ice:['霜羽',8,'击中两路。结冰的路线下一回合无法进入。'],
  fire:['熔痕',11,'点燃一路。相同位置下一轮追加伤害。'],
  drain:['星蚀',10,'命中后额外消去 2 点龙焰。'],
  eclipse:['暗月',12,'全场攻击，受到伤害时会消去 1 点龙焰。']
}
export const PLOTS=[
  ['石门试锋',5,92,5,6,11,'spear cleave rest slam spear cleave'],
  ['日轮逆转',10,142,6,8,13,'cleave wall spear rest slam cleave spear'],
  ['林庭禁令',16,190,7,10,15,'cleave spear wall rest slam cleave wall spear'],
  ['寒羽初落',22,174,6,9,14,'ice spear cleave rest slam wall'],
  ['封冻回廊',30,218,7,11,16,'ice cleave spear ice wall rest slam'],
  ['暴雪王座',40,254,8,12,17,'ice ice cleave rest slam wall spear ice'],
  ['重锤与火',52,223,7,11,16,'fire cleave spear rest slam fire wall'],
  ['熔岩长阶',64,262,8,12,18,'fire fire cleave wall rest slam spear'],
  ['不熄之炉',80,301,9,14,19,'fire cleave fire rest slam fire wall cleave'],
  ['星光陨落',110,285,8,13,18,'drain spear eclipse fire wall cleave'],
  ['逆转天象',155,331,9,15,20,'ice drain fire rest slam cleave eclipse wall'],
  ['万星归一',240,375,10,17,22,'fire drain ice cleave eclipse wall rest slam drain']
].map(([name,gate,hp,guard,par,limit,seq],id)=>({id,name,gate,hp,guard,par,limit,zone:Math.floor(id/3),tier:id%3,moves:seq.split(' ')}))
export const TRAITS=[
  ['破晓之盾','每回合抵消 2 点伤害。'],
  ['风眼','命中弱点的出击多造成 5 点伤害。'],
  ['星焰','破韧后的追击额外造成 14 点伤害。'],
  ['碎甲','击破额外削去 1 点韧性。'],
  ['白羽','每次成功挡下攻击后恢复 5 点生命。'],
  ['追影','首领生命在三成以下时攻击伤害 +9。'],
  ['燃枪','出击获得额外 1 点龙焰。'],
  ['霜潮','龙技消耗降低 1 点。'],
  ['王旗','生命上限 +12，格挡时多反击 7 点。']
]
export const DRAGON_ART=[
  ['焚天','flame','单体重击，弱点伤害更高。'],
  ['凝时','ice','使首领本回合停止行动。'],
  ['春潮','heal','攻击并恢复 15 点生命。']
]
export const STYLES=[
  ['均衡','guard',0,'攻守平衡。'],
  ['先锋','swords',3,'开场获得 2 点额外龙焰，生命上限降低 6。'],
  ['壁垒','shield',9,'格挡多恢复 1 点龙焰，反击伤害 +5。'],
  ['穿云','bow',18,'弱点追击伤害 +6，未命中弱点时出击伤害 −3。'],
  ['逆鳞','rage',27,'龙技伤害 +13，生命上限降低 8。']
]
export const MOVES=[
  ['出击','swords','命中弱点时伤害和充能翻倍。'],
  ['格挡','guard','挡住攻击时反击，并获得额外龙焰。'],
  ['击破','hammer','一次削去 3 至 4 点韧性。'],
  ['龙技','dragon','消耗龙焰，以搭档的能力发动合击。']
]
export const LABELS=['左','中','右']
export const stars=n=>(n&1)+((n>>1)&1)+((n>>2)&1)
export const totalStars=h=>h.medals.reduce((n,x)=>n+stars(x),0)
export const canHunt=(s,id)=>Number.isInteger(id)&&!!PLOTS[id]&&s.stage>=PLOTS[id].gate&&(!PLOTS[id].tier||!!s.hunt?.medals[id-1])
export const goals=p=>['击退首领','受伤 ≤ 1 次',p.par+' 回合内']
export const rewardFor=(p,k)=>{
  const scale=1+p.zone
  return [{ore:30*scale,book:4*scale},{scale:15*scale,elixir:5*scale},{star:30*scale,gem:60*scale}][k]
}
export const stylesAllowed=h=>STYLES.filter(x=>x[2]<=totalStars(h)).length
