// 360×450 逻辑战场。绘制和移动沿用同一组圆角折线，塔位不侵占道路。
const chain=(...parts)=>parts.flat()
const harborTail=[[105,190],[54,221],[54,282],[84,310],[243,310],[272,340],[272,384],[237,417],[178,417],[152,450]]
const iceTail=[[180,398],[180,450]]
const fireTail=[[135,235],[91,195],[91,142],[181,142],[181,307],[137,347],[73,347],[73,400],[152,400],[180,450]]
export const QUARTERS=[
  {name:'麦穗码头',short:'草谷',motto:'顺着风车的影子，守好装满麦穗的最后一班船。',art:'bulwark0',enemy:12,
    road:['#80532d','#c5864d','#efc888','#ffe5ad'],units:[0,1,2,3,4,6],
    routes:[chain([[0,64],[269,64],[305,101],[305,154],[267,190]],harborTail),chain([[53,0],[53,130]],harborTail)],
    pads:[[146,127],[232,128],[125,252],[220,251],[306,253],[106,363],[199,363],[33,362]]},
  {name:'双桥雪关',short:'雪桥',motto:'冰川裂出两条栈道，守军只剩一座灯塔。',art:'bulwark1',enemy:13,
    road:['#294464','#527da0','#b4e6f2','#fcffff'],units:[1,2,8,3,7,4],
    routes:[chain([[64,0],[64,71],[290,181],[290,230],[72,325],[72,360],[143,398]],iceTail),
      chain([[296,0],[296,71],[70,181],[70,230],[288,325],[288,360],[217,398]],iceTail)],
    pads:[[145,194],[215,194],[126,61],[234,61],[50,126],[310,126],[73,277],[287,277],[180,337]]},
  {name:'烬岩船厂',short:'火港',motto:'跨过地脉的最后一道弯，才是魔龙的目标。',art:'bulwark2',enemy:14,
    road:['#341e28','#8d4d3f','#cf8460','#ffce87'],units:[5,9,11,10,7,4],
    routes:[chain([[0,52],[278,52],[313,91],[313,181],[269,235]],fireTail),
      chain([[360,366],[298,366],[298,314],[253,280],[208,280],[208,235]],fireTail)],
    pads:[[253,163],[134,95],[133,189],[43,190],[110,287],[246,332],[234,401],[311,257],[39,99]]},
]
export const GUNS=[
  {name:'青翎弩楼',short:'弩楼',pic:'bastion0',color:'#9ff595',job:'速射',tip:'快射对空，优先拦截飞行目标。',price:[60,75,105],reach:104,
    branches:[['鹰眼','破甲箭，首领额外受伤。'],['穿林','连射两箭，可分别命中两个敌人。']]},
  {name:'赤铜炮台',short:'炮台',pic:'bastion1',color:'#ffb369',job:'群伤',tip:'地面爆破，击中一片敌人。不能对空。',price:[80,90,130],reach:98,
    branches:[['爆燃','炮火留下灼烧，持续 3 秒。'],['碎甲','爆破范围更大，破除 55% 护甲。']]},
  {name:'寒潮棱镜',short:'冰塔',pic:'bastion2',color:'#8ae7fa',job:'减速',tip:'冰爆减速一片敌人，冰霜使雷击增伤 50%。',price:[65,80,115],reach:91,
    branches:[['冰封','每三击冻结一片敌人。'],['霜印','受霜印的敌人受到的所有伤害增加 32%。']]},
  {name:'星弧雷塔',short:'雷塔',pic:'bastion3',color:'#e2a3ff',job:'穿甲',tip:'雷击弹射，穿透护甲，优先攻击被减速的敌人。',price:[90,100,145],reach:93,
    branches:[['风暴','雷击最多连接六个目标。'],['聚雷','闪电更集中，落单目标额外承受回击。']]},
]
export const DECREES=[
  ['守备','rally',0,'开局增加 40 军令，可提前多造一座塔。'],
  ['强弓','bow',5,'所有塔射程增加 12，攻击提高 10%。'],
  ['星陨','meteor',12,'陨火伤害增加 55%，冷却缩短至 7 秒。'],
  ['风暴','thunder',22,'冰雷连携伤害提高至 210%，所有塔攻速提高 15%。']
]
export const MISSIONS=[
  ['钟楼下的哨声',3,3,135,'巡风初阵','部署两座塔。',0],
  ['跃过麦浪',3,4,150,'猎鹰小队','场上有一座二级以上弩楼。',1],
  ['北坡狼烟',5,4,165,'冰雷交响','同时部署冰塔和雷塔。',2],
  ['夺船者',8,5,180,'弯道狙击','把一座塔专精至三级。',3],
  ['裂开的冰湖',12,4,190,'雪中爆破','同时部署炮台和冰塔。',4],
  ['穿甲的风',15,5,205,'双翼防空','场上有两座二级以上对空塔。',5],
  ['哨兵失联',19,5,220,'烽火相接','部署四种不同的塔。',6],
  ['霜门震颤',24,6,235,'交叉火力','场上至少两座三级塔。',7],
  ['沉船之下',30,5,245,'熔岩倒灌','场上有一座碎甲炮台或鹰眼弩楼。',8],
  ['逆流作战',40,5,260,'冰与火的和声','一座三级冰塔配合一座二级以上炮台。',9],
  ['冷却塔失守',55,6,275,'雷神之网','两座二级以上雷塔与一座冰塔。',10],
  ['船坞终夜',75,6,300,'四座灯火','部署四种塔，其中至少两座达到三级。',11]
].map(([name,gate,waves,command,badge,goal,id])=>({id,name,gate,waves,command,badge,goal,zone:Math.floor(id/4),boss:id%4===3}))
export const matchGoal=(id,towers)=>{
  const a=towers.filter(Boolean)
  const count=(kind,level=1,path=-1)=>a.filter(t=>(kind===-1||kind===t.kind)&&t.level>=level&&(path===-1||path===t.path)).length
  const all=new Set(a.map(t=>t.kind)).size===4
  return !![a.length>=2,count(0,2),count(2)&&count(3),count(-1,3),count(1)&&count(2),
    count(-1,2)-count(1,2)>=2,all,count(-1,3)>=2,count(1,3,1)||count(0,3,0),
    count(2,3)&&count(1,2),count(3,2)>=2&&count(2),all&&count(-1,3)>=2][id]
}
export const countMarks=m=>(m&1)+((m>>1)&1)+((m>>2)&1)
export const medals=r=>r.marks.reduce((n,m)=>n+countMarks(m),0)
export const namesFor=m=>['守住港门','城门完好',m.badge]
export const emblemReward=(m,i)=>i===0?{coin:700+260*m.id,ore:10+4*m.id}:i===1?{firepot:8+4*m.zone}:{elixir:3+m.zone*2,star:3+m.id}
export const canPlay=(s,id)=>Number.isInteger(id)&&!!MISSIONS[id]&&s.stage>=MISSIONS[id].gate&&(!id||!!s.rampart.marks[id-1])
export const startFunds=(m,stars,doctrine)=>m.command+Math.floor(stars/3)*5+(doctrine===0?40:0)
export const hasAir=id=>id===3||id===9
export const STRENGTH=12
export const PAD_NONE=-1
export const RANK_BONUS=level=>level===3?12:level===2?6:0
export const rangeOf=(t,doctrine)=>GUNS[t.kind].reach+RANK_BONUS(t.level)+(doctrine===1?12:0)
export const COST=t=>GUNS[t.kind].price.slice(0,t.level).reduce((a,v)=>a+v,0)

export function smoothRoad(line){
  const pts=[line[0]]
  const advance=(a,b,n)=>{
    const d=Math.hypot(b[0]-a[0],b[1]-a[1]),f=Math.min(.4,n/d)
    return [a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])]
  }
  for(let k=1;k<line.length-1;k++){
    const [x,y]=line[k],a=advance(line[k],line[k-1],24),b=advance(line[k],line[k+1],24)
    for(let step=0;step<=6;step++){
      const t=step/6,s=1-t
      pts.push([a[0]*s*s+2*s*t*x+b[0]*t*t,a[1]*s*s+2*s*t*y+b[1]*t*t])
    }
  }
  pts.push(line.at(-1))
  const spans=[]
  let total=0
  for(let k=1;k<pts.length;k++){
    const [x,y]=pts[k-1],dx=pts[k][0]-x,dy=pts[k][1]-y,length=Math.hypot(dx,dy)
    if(length<.001)continue
    spans.push({x,y,dx,dy,length,start:total,end:total+length})
    total+=length
  }
  return {pts,spans,total}
}
export function progressAt(line,distance){
  const span=line.spans.find(t=>t.end>=distance)||line.spans.at(-1)
  const t=Math.min(1,Math.max(0,(distance-span.start)/span.length))
  return {x:span.x+t*span.dx,y:span.y+t*span.dy,dx:span.dx,dy:span.dy}
}
export const ROADS=QUARTERS.map(q=>{
  const roads=q.routes.map(smoothRoad)
  // 支路汇入主路后只绘制一次路面细节和动向标记。
  const [a,b]=roads.map(r=>r.spans)
  for(let i=1;i<=Math.min(a.length,b.length);i++){
    const l=a.at(-i),r=b.at(-i)
    if(l.x!==r.x||l.y!==r.y)break
    roads[1].merge=r.start
  }
  return roads
})
export const roadsFor=m=>ROADS[m.zone].slice(0,m.id<=1?1:2)
