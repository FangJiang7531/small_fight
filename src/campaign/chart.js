import {CHAPTERS,FEATURES,HEROES,TROOPS} from '../content.js'
import {stageInfo,stageTag,clamp,prize} from '../world.js'
import {markPreview} from '../chronicle.js'

// 每份航志接续章节开场，按实际攻下的据点逐段开放。战利品与战斗结算用同一份规则。
export const BOOKS=[
  ['windharbor','缺了一声的晨钟','草地上散着铜屑，风铃没被吃掉。','林哨挂着一张告示。大王要征走全谷的钟。','河对面响起清亮的一声，斥候向峰顶挥旗。','最后一颗风铃回到了钟架。它的内壁结满冰花。'],
  ['frostline','冰层下的访客','狼群没有过河，所有脚印都停在冰壁前。','冰下的信使回敲三声，敲出了旧港的暗号。','雪猿在裂谷边打转，冰层下透出一星火光。','冰墙轰然倒下。信使怀里紧紧抱着一枚火种。'],
  ['caldera','无人驾驶的矿车','车厢空空荡荡，车轮里却嵌着刚融化的铁。','矮人指着黑烟。山里的风炉在倒吸空气。','回程车翻出一把铜钥匙，齿纹像座钟塔。','矿车停在钟塔前。炉火又亮了，钥匙自己转了半圈。'],
  ['starpalace','失踪的一刻','塔下的人把同一块面包买了十二次。','每次钟声过后，只有我们的脚印还留在广场上。','三只影子重合的一刻，指针露出背面的缺口。','钟摆落下，古城终于走过正午。城门外长出新叶。'],
  ['sanctuary0','第七条路','来时路被藤蔓缝住了，树冠上却系着航标。','顺着风向留下六根羽毛，只有一根往回飞。','倒退着走过最后一座桥，树根下传来海浪声。','风从脚下涌来。第七条路直通北方的港口。'],
  ['sanctuary1','无人认领的船','桅杆上刻着王城的名字，船身却比王城更老。','货舱里沉睡着一台发条信鸽，翅下压着三片鳞。','桅灯亮了。照来的光把雪地染成红色。','第一道晨光穿过船舱，羽翼巨大的影子向南飞去。'],
  ['sanctuary2','空壳里的回响','收好三片蛋壳，壳心还有一点余温。','滚烫的灰里藏着一串歪歪扭扭的小脚印。','三个声音在深谷里轮流应答，像在排练一首歌。','雏龙踏上归途。它们唱的歌，正是斗场的号角。'],
  ['sanctuary3','写在风里的名字','台阶下有块石碑，所有名字都被风磨平了。','看台空无一人，欢呼却从四面八方传来。','把号角交还给守卫，他对着云海喊出第一声。','龙听见了自己的名字，振翅吹散一片浓雾。'],
  ['air0','萤火作灯','第一盏灯亮起，迷途的斥候从雾里走来。','溪水把萤光带到高处，倒映出一列离港的船。','斥候齐声吹哨，林梢上的寒霜簌簌落下。','所有人都到了。最后一盏灯指着雪峰深处的栈桥。'],
  ['air1','最后一班船','北风太紧，支撑栈桥的绳索只剩两根。','船长把最后一件行李扔下，腾出一个座位。','气囊已经鼓起。队尾的孩子还在等他的信鸽。','白鸽追上了最后一班船，脚环里藏着深井的地图。'],
  ['air2','托起群岛的齿轮','掉进深井的碎石过了很久才传回声响。','老工匠扒开焦黑的岩壳，露出一枚反转的齿轮。','再把传动链拉高两格，浮岛就能越过熔岩线。','机关恢复转动，十二座浮岛排成一道通往天外的阶梯。'],
  ['observatory','远方的第二声钟','星光在石阶上留下一行行发亮的足迹。','云门背面刻着熟悉的纹章。两边的信鸽同时抵达。','穿过最后一阵逆风，似乎又听见了故乡的钟声。','救援的旗帜越过云门。新星环的草原，晨钟正要敲响。']
]
const SPECIAL={4:'第三位上阵英雄',60:'星图与烬羽之门',80:'天极之门',100:'新裂隙契约',140:'新裂隙契约',180:'新裂隙契约'}
export function unlocksAt(s,n){
  const list=Object.values(FEATURES).filter(([gate])=>gate===n).map(([,name])=>name)
  for(const t of TROOPS)if(t.gate===n)list.push(t.name)
  for(const h of HEROES)if(h.gate===n&&!s.heroes[h.id])list.push(h.name)
  if(SPECIAL[n])list.push(SPECIAL[n])
  return list
}
export function forecast(s,n){
  for(let m=n;m<=Math.ceil(n/5)*5;m++){
    const list=unlocksAt(s,m)
    if(list.length)return {at:m,note:list.join('、'),unlocks:true}
  }
  const boss=Math.ceil(n/5)*5
  return {at:boss,note:boss%20?'首领战 · 风印 ×3':'章节决战 · 天穹敕印 ×1',unlocks:false}
}
export function chapterView(s,p={}){
  const next=s.stage+1
  const n=Number.isSafeInteger(p.replay)&&p.replay>0&&p.replay<=Math.ceil(next/20)*20?p.replay:next
  const st=stageInfo(n),c=st.chapter,book=BOOKS[c.id]
  const base=n-st.pos,chapter=(base/20)+1,cleared=clamp(s.stage-base,0,20)
  const ahead=n>next,first=n>s.stage
  const sealText=ahead?'需先通关 '+stageTag(n-1):first?'首胜':'已通关'
  const gain={...prize(n,first,s.tech[3]),...first?markPreview({stage:n},'stage'):{}}
  const entries=[c.story,...book.slice(2)].map((copy,i)=>({stage:base+i*5,copy,open:cleared>=i*5}))
  const arc=forecast(s,n)
  return {next,n,st,c,book,chapter,base,cleared,ahead,first,sealText,gain,entries,arc}
}

// 每章由四段曲线连接。战役罗盘的图层与实际触区共用同一组坐标。
const POINTS=[[42,263],[103,243],[166,255],[234,262],[312,242],
  [280,179],[211,194],[151,182],[94,172],[37,193],
  [70,119],[140,124],[193,108],[253,123],[316,111],
  [283,46],[226,55],[168,41],[113,57],[46,42]]
export function track(id){
  const mirror=id%2
  return POINTS.map(([x,y],i)=>{
    const phase=Math.round(Math.sin(i*3+id*2)*4)
    return [mirror?360-x:x,y+phase]
  })
}
// 平滑相邻段，避免首领节点前后出现尖角或线段断口。
export function trail(points){
  return points.slice(1).map(([x,y],i)=>{
    const [a,b]=points[i],[l,t]=points[i-1]||points[i],[r,u]=points[i+2]||[x,y]
    return 'M'+a+' '+b+'C'+[a+Math.round((x-l)/6),b+Math.round((y-t)/6),x-Math.round((r-a)/6),y-Math.round((u-b)/6),x,y].join(' ')
  })
}
export const nextLand=chapter=>CHAPTERS[chapter%CHAPTERS.length].name
