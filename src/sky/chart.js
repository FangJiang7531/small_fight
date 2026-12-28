// 每条航线独立推进。关卡星标按目标做并集，重试永不扣除已取得的星标。
export const REGIONS=[
  {name:'琥珀海峡',boss:'逐日凰',gate:[11,12,13,15,18,20,24,28,32,36,40,45],
    stops:'风车起飞坪 瀑布上游 牧歌哨所 蓝铃弯 月桂长坡 流云台 南风锚地 双子钟楼 赤霞谷 螺旋气流 风神廊 日冕之庭'},
  {name:'极光冰峡',boss:'渊蓝鲸鳐',gate:[18,22,28,35,43,52,62,72,82,94,108,120],
    stops:'第一片雪 冰河渡口 白鲸港 浮冰裂隙 长夜航标 失落松林 冰晶浮桥 极昼钟 息风高地 云端冰堡 霜羽祭坛 深渊之镜'},
  {name:'暮樱天苑',boss:'蚀月龙王',gate:[32,39,48,60,74,90,110,130,150,180,210,240],
    stops:'霞光驿站 花雨石阶 暮色画廊 绯色回廊 旧王座 折翼星桥 迷雾天街 风暴隘口 碎星阵 晚钟尽头 蚀月回旋 天穹彼岸'}
]
export const FLIGHT_TYPES=[
  {title:'烈羽散射',skill:'焚天星落',style:'三道火羽横扫，龙息轰击全屏并持续灼烧。'},
  {title:'寒晶穿刺',skill:'霜海凝时',style:'冰矛贯穿敌阵，龙息可冻结敌人和弹幕 4 秒。'},
  {title:'逐风叶刃',skill:'万叶回响',style:'叶刃追击最近的目标，龙息恢复 2 点生命并抵挡下一击。'}
]
export const ORDERS=[
  ['雁行','成群的尖兵从两侧合围。'],
  ['突袭','戴铁盔的猛禽会沿斜线扑向你。'],
  ['霰弹','重甲虫会向下方打出扇形弹幕。'],
  ['封锁','拦截带骷髅旗的武装飞艇，躲开红色预警带。']
]
export const ROUTES=REGIONS.flatMap(({name,gate,boss,stops},zone)=>gate.map((n,i)=>{
  const id=zone*12+i
  const tier=zone*5+i
  const group=i%4
  const waves=6+zone+Math.floor(i/3)
  return {id,zone,i,gate:n,boss,name:stops.split(' ')[i],region:name,tier,group,waves,
    number:(zone+1)+'-'+(i+1),hitLimit:Math.max(1,4-Math.floor(tier/6)),
    required:Math.floor(waves*(4+tier*.11)),seed:527+id*7183}
}))
export const freshSky=()=>({medals:Array(36).fill(0),best:Array(36).fill(0),preferred:0})
export const stars=bits=>(bits&1)+((bits>>1)&1)+((bits>>2)&1)
export const skyStars=(s,zone)=>s.sky.medals.reduce((a,m,i)=>a+(zone===undefined||Math.floor(i/12)===zone?stars(m):0),0)
export function canFly(s,id){
  const r=ROUTES[id]
  return !!r&&Number.isInteger(id)&&s.stage>=r.gate&&(r.i===0||!!(s.sky.medals[id-1]&1))
}
export function favor(s,zone){
  const base=zone*12
  const pick=ROUTES.slice(base,base+12).find(r=>!(s.sky.medals[r.id]&1))
  if(pick)return pick.i
  return ROUTES.slice(base,base+12).find(r=>s.sky.medals[r.id]!==7)?.i??11
}
export function readSky(raw,s){
  const v=freshSky()
  if(raw===undefined)return v
  const whole=(x,n=1e8)=>Number.isSafeInteger(x)&&x>=0&&x<=n
  const series=a=>Array.isArray(a)&&a.length===ROUTES.length&&a.every(n=>whole(n))
  if(!series(raw?.medals)||!series(raw?.best)||!whole(raw?.preferred,2)||!s.dragons[raw.preferred])throw Error('巡空记录无效')
  for(const r of ROUTES){
    const bits=raw.medals[r.id],best=raw.best[r.id]
    if(![0,1,3,5,7].includes(bits)||!!bits!==!!best||(bits&&(s.stage<r.gate||r.i&&!raw.medals[r.id-1])))throw Error('巡空航线无效')
  }
  return {medals:raw.medals.slice(),best:raw.best.slice(),preferred:raw.preferred}
}
export function skyLoot(route,bits){
  const {zone,i}=route
  const items={}
  if(bits&1)Object.assign(items,{scale:18+zone*9+i*2,gem:60+zone*25+i*5})
  if(bits&2)items.ore=30+zone*20+5*i
  if(bits&4)items.book=6+zone*3+i
  if((bits&1)&&i%4===3)items.star=25+zone*15+i*3
  return items
}
export const gainFor=bits=>6*(bits&1)+2*stars(bits&6)
