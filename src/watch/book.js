import {HEROES,FOES} from '../content.js'

export const FPS=30, W=360, H=518
export const WARDS=[
  {name:'萤灯夜庭',tag:'夜庭',foes:[0,0,1,6,2,5],boss:12,color:'#98efad',weather:'晚风',text:'风铃被吹落了。追上灯火，就能找到藏进花园的斥候。'},
  {name:'雪线回廊',tag:'冰廊',foes:[4,3,2,8,5,7],boss:13,color:'#94e7ff',weather:'冰痕',text:'北风沿石缝漫过，脚下的蓝光结冰前，记得留一次冲刺。'},
  {name:'烬潮船坞',tag:'船坞',foes:[9,4,10,7,11,5],boss:14,color:'#ffb671',weather:'火雨',text:'熔炉还在漏火。避开红圈，抢在龙王之前点亮最后的信标。'}
]
const roads=[
  ['晚钟响起',1,21,'花圃初战'],['空中暗影',2,25,'蝠群夹击'],['巡游猎手',4,28,'长弓齐射'],['风铃王座',6,32,'斧王冲锋'],
  ['覆雪长阶',10,29,'冰霜预警'],['冰湖追逐',15,32,'狼群奔袭'],['碎星门扉',20,35,'岩盾先锋'],['静默之冠',25,38,'冰川震荡'],
  ['入坞信号',34,36,'岩浆散射'],['绯红索桥',45,38,'巫医援军'],['熔火心室',60,41,'火雨连击'],['风暴之眼',80,44,'龙王压境']
]
export const RUNS=roads.map(([name,gate,arrival,rule],id)=>{
  const zone=Math.floor(id/4),ward=WARDS[zone],chief=id===11?15:ward.boss
  return {name,gate,arrival,rule,id,zone,ward,chief,chiefName:FOES[chief].name,limit:arrival+24,
    cap:id===0?10:Math.max(4,9-Math.floor(id/2)),quota:[55,82,97,142,130,184,212,240,235,255,337,378][id],art:'watchField'+zone}
})
export const ARTS=[
  {name:'回旋飞剑',color:'#ffcf75',key:'剑',notes:['两柄飞剑环绕，每次穿过敌人造成伤害','增加一柄飞剑，外圈更宽','四剑同时出鞘，击退靠近的敌人'],need:4,ascend:'万剑朝阳',effect:'剑阵双环，飞剑转速提高'},
  {name:'星链',color:'#ecabff',key:'雷',notes:['自动落雷，向附近两个目标弹射','雷击弹射五次，可跨越更远距离','连锁七次，优先击中首领'],need:2,ascend:'龙吟霆光',effect:'冰霜引雷，对减速敌人造成双倍雷伤'},
  {name:'霜潮',color:'#91eaff',key:'冰',notes:['向四周激起冰环，减速附近敌人','冰环扩张，冻结普通敌人片刻','释放间隔缩短，冻结时间延长'],need:5,ascend:'冰海王冠',effect:'冰环覆盖更远，命中敌人时恢复生命'},
  {name:'落焰',color:'#ff996b',key:'焰',notes:['向最近的敌人投下爆裂火种','增加第二枚火种，扩大爆炸范围','三枚火种追击不同方向的敌人'],need:0,ascend:'赤羽燎原',effect:'火种爆炸后留下持续燃烧的火场'},
  {name:'林风连矢',color:'#a8f7c3',key:'箭',notes:['主武器增加两支散射箭','所有飞箭可穿透一个额外目标','增加两支散射箭，贯穿伤害提高']},
  {name:'引路萤灯',color:'#e9ff99',key:'灯',notes:['扩大拾取范围，每 5 秒恢复 6 点生命','移动速度提高，萤灯恢复 11 点生命','拾取范围再次扩大，萤灯恢复 16 点生命']}
]
export const INITIAL=[0,4,1,0,5,4,3,2,0]
export const TRAITS=[
  '每次冲刺附带一次剑击','长弓箭矢额外穿透一个敌人','星链引雷快四分之一','受到的伤害降低两成','恢复量提高五成',
  '冲刺恢复只要 2 秒','火种会多爆裂一次','霜潮的范围增加 30','开场护盾抵挡三次伤害'
]
export const evolved=(a,i)=>!!ARTS[i]?.ascend&&a[i]>=3&&a[ARTS[i].need]>=1
export const artPic=(a,i)=>'watchArt'+(evolved(a,i)?8+i:i)
export const artTitle=(a,i)=>evolved(a,i)?ARTS[i].ascend:ARTS[i].name
export const levelMarks=[4,11,20,31,46,64,85,109,135,167]
export const medals=w=>w.records.reduce((sum,r)=>sum+(r.mark&1)+((r.mark>>1)&1)+(r.mark>>2),0)
export function setup(s,id,pilot){
  const lv=s.heroes[pilot]||1,master=Math.floor(medals(s.watch)/3)
  // 老玩家能受益，仍需走位躲开危险。军团养成加成有独立上限。
  const growth=Math.min(42,Math.round(Math.sqrt(lv-1)*2.6+s.keep*.8+s.gear[0]*.55))
  const max=115+Math.min(52,Math.floor((lv-1)*.28+s.keep+s.gear[1]))+master*3
  const dragon=s.stage>=5&&s.dragons[s.dragon]?s.dragon:-1
  return {id,pilot,dragon,max,pct:100+growth+master*2}
}
export const available=(s,id)=>!!RUNS[id]&&s.stage>=RUNS[id].gate&&(!id||!!s.watch.records[id-1].mark)
export const daily=s=>s.watch.day===s.today.day?s.watch.route:s.today.day%Math.max(1,RUNS.filter(m=>available(s,m.id)).length)
export const contract=s=>RUNS[daily(s)]
export const bounty=id=>({firepot:8,coin:500+id*300,star:3+Math.floor(id/4)})
export const goals=m=>['击败'+m.chiefName,'受击不超过 '+m.cap+' 次','击退 '+m.quota+' 名敌人']
export const awards=(m,i)=>i===0?{ore:12+3*m.id,coin:840+360*m.id}:i===1?{firepot:10+2*m.zone}:{elixir:3+2*m.zone,star:4+m.id}
export const lineup=s=>HEROES.filter(h=>s.heroes[h.id]>0)
