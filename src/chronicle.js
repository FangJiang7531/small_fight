// 前线锻甲、联结和藏品均为存档的一部分。两种纪念印只记录游玩里程碑。
export const QUALITY=[
  ['普通','#8397aa'],['精良','#23986e'],['稀有','#278bea'],['史诗','#9a5fe0'],['传说','#e89028'],['神话','#e94d67'],['星穹','#d89533']
]
export const SLOTS=[
  ['刃','blade','攻击'],['冠','circlet','生命'],['甲','plate','生命'],['靴','shoes','攻速'],['戒','ring','暴击'],['袍','cape','技能']
]
export const SIGILS=[
  ['晨樱之约','花开时，第一支云帆商队重回故乡。','生命'],
  ['潮歌螺','把它放在耳边，能听见失落群岛的港钟。','攻击'],
  ['风灵竖琴','绿林的守望者用它为每一位出征者奏乐。','技能'],
  ['赤凤翎','它穿过火山的灰烬，仍保留着日落的颜色。','暴击'],
  ['逆旅沙漏','每粒细沙都是探险家错过的一次归期。','攻速'],
  ['雾海长明灯','迷失航向的飞艇，跟随这抹青光回港。','生命'],
  ['夜空之瞳','上一个星环的天空，被收拢在这颗球里。','技能'],
  ['织星仪','怀表上缺失的一格，标记着天穹之门。','攻击'],
  ['无垠王冠','失落群岛的第一位国王，曾将它赠给黎明。','生命'],
  ['银阶独角兽','守在世界尽头，只为旅人开一次门。','攻速'],
  ['永昼蔷薇','冰原没有春天，直到这一枝花盛开。','暴击'],
  ['天使长翼','传说它曾托起整座龙翼浮岛。','技能'],
  ['涅槃焰心','旧世界熄灭时，最后一束火从灰烬中升起。','攻击'],
  ['苍穹誓剑','当所有星辰排成一线，剑鞘会发出清鸣。','攻击']
]
export const CREW=[
  ['破晓双星',[0,1],'攻击'],['晨曦祷言',[0,4],'生命'],['银月回响',[2,7],'技能'],['战场铁壁',[3,8],'生命'],
  ['猩红疾影',[5,6],'暴击'],['疾风猎团',[1,5],'攻速'],['王座誓约',[0,6,8],'攻击'],['星辰乐章',[2,4,7],'技能']
]
export const RANK_WORDS=['旅人','青岚','星涌','月轮','曙光','龙魂','天穹']
export const SPEC=[['疾风','攻速','feather'],['耀阳','攻击','flame'],['玄冰','生命','ice']]
export const SKY_TARGETS=[0,4,10,22,45,86,156]
export function createChronicle(){
  return {scene:0,progress:0,anvil:1,crafted:0,armor:[1,1,1,1,1,1],foes:0,links:[],marks:0,edicts:0,
    sigils:Array(14).fill(0),worn:[],reads:[],seen:[],wins:0,mastery:0,
    seal:0,spec:1,dispatch:null,journeys:0,achieved:[],heirloom:0}
}
const integer=(v,m=1e10)=>Number.isSafeInteger(v)&&v>=0&&v<=m
const indexes=(l,n,max)=>Array.isArray(l)&&l.length<=n&&new Set(l).size===l.length&&l.every(i=>integer(i,max))
export function restoreChronicle(raw,stage){
  const c=createChronicle()
  if(!raw)return c
  function check(ok){if(!ok)throw Error('远征档案校验失败')}
  for(const [key,v] of Object.entries(c)){
    if(typeof v==='number'&&raw[key]!==undefined){check(integer(raw[key]));c[key]=raw[key]}
  }
  for(const k of ['armor','sigils']){
    check(Array.isArray(raw[k])&&raw[k].length===c[k].length&&raw[k].every(x=>integer(x,1e7)))
    c[k]=raw[k].slice()
  }
  check(c.seal<=6&&c.armor.every(n=>n>=SKY_TARGETS[c.seal]))
  check(c.anvil>=1&&c.progress<5&&c.spec<=2&&c.scene<=4)
  for(const [k,m,max] of [['worn',3,13],['links',CREW.length,CREW.length-1],['seen',14,13],['achieved',1000,9999]]){
    if(!raw[k])continue
    check(indexes(raw[k],m,max));c[k]=raw[k]
  }
  check(c.worn.every(i=>c.sigils[i]>0))
  // 早期版本有过低关卡存档多戴藏品的情况，只解除超出当前佩戴位的部分。
  if(Number.isInteger(stage))c.worn=c.worn.slice(0,socketCount({stage}))
  if(Array.isArray(raw.reads))c.reads=raw.reads.filter(x=>integer(x,13)).slice(0,40)
  if(raw.dispatch){
    const {id,at,hero}=raw.dispatch
    check(integer(id,2)&&integer(at,1e14)&&integer(hero,8))
    c.dispatch={id,at,hero}
  }
  return c
}
export const rankOf=n=>Math.max(0,SKY_TARGETS.findLastIndex(x=>x<=n))
export const levelOf=(s,id)=>s.chronicle.armor[id]
export const anvilCost=s=>({wood:145+90*s.chronicle.anvil,coin:220+170*s.chronicle.anvil})
export const anvilMax=s=>Math.max(2,s.keep*3)
export const armorCap=s=>Math.max(4,2+Math.floor(s.stage*1.2)+s.chronicle.anvil*2)
export const linkActive=(s,i)=>CREW[i][1].every(k=>s.heroes[k])
export const socketCount=s=>s.stage>=40?3:s.stage>=12?2:1
export function progressForge(s,n=1){
  const c=s.chronicle
  let last=-1
  c.progress+=n
  while(c.progress>=5){
    c.progress-=5
    const k=c.crafted%6
    c.crafted++
    if(c.armor[k]<armorCap(s)){
      c.armor[k]=Math.min(armorCap(s),c.armor[k]+1+Math.floor(c.anvil/6))
      last=k
    }else{
      s.bag.ore+=1
      last=6
    }
  }
  return last
}
export const slotTitle=(s,i,r=rankOf(levelOf(s,i)))=>RANK_WORDS[r]+['长剑','战盔','胸甲','长靴','指环','披风'][i]
export const armorArt=(rank,slot)=>rank?'gear'+rank+'_'+slot:(SLOTS[slot]?.[1]||['shield','mallet'][slot-6])
// 每件高阶装备同时满足低阶要求。以现有等级计算，旧存档无需补发或迁移。
export const SET_EFFECTS=[[2,'攻击',.008],[4,'生命',.012],[6,'技能',.01]]
export function armorGroups(c){
  return SKY_TARGETS.slice(1).map((level,i)=>{
    const count=c.armor.filter(v=>v>=level).length
    return {rank:i+1,level,count,name:RANK_WORDS[i+1]}
  })
}
export function nextForge(s){
  const c=s.chronicle,i=c.crafted%6,level=c.armor[i],cap=armorCap(s)
  if(level>=cap)return {i,rank:rankOf(level),title:'精铁 ×1',pic:'ore',recycle:true}
  const target=Math.min(cap,level+1+Math.floor(c.anvil/6)),rank=rankOf(target)
  return {i,rank,title:slotTitle(s,i,rank),pic:armorArt(rank,i),target,promote:rank>rankOf(level)}
}
export function crestSlots(s){
  const c=s.chronicle
  const bonus={攻击:0,生命:0,技能:0,暴击:0,攻速:0}
  const a=c.armor
  const raw=x=>.022*Math.max(0,x-1)+rankOf(x)*.04
  bonus.攻击=raw(a[0]);bonus.生命=raw(a[1])*.7+raw(a[2])*.7
  bonus.攻速=.22*(a[3]-1)/(a[3]+38);bonus.暴击=.18*(a[4]-1)/(a[4]+49);bonus.技能=.4*(a[5]-1)/(a[5]+41)
  for(const {count} of armorGroups(c)){
    for(const [need,stat,gain] of SET_EFFECTS)if(count>=need)bonus[stat]+=gain
  }
  for(const i of c.links)if(linkActive(s,i))bonus[CREW[i][2]]+=CREW[i][1].length===3?.055:.028
  const {total}=museumBonuses(c)
  for(const key of Object.keys(total))bonus[key]+=total[key]
  if(s.stage>=20)bonus[SPEC[c.spec][1]]+=[.075,.12,.15][c.spec]
  const step=c.mastery*.022+c.heirloom*.13
  bonus.攻击+=step;bonus.生命+=step
  return bonus
}
export const grade=i=>i>=8?6:i<3?2:i<6?3:4
// 重复收录只提升佩戴增益。暴击、攻速采用单独的系数，避免叠满装备后无条件暴击。
const tempo=i=>['暴击','攻速'].includes(SIGILS[i][2])
export const exhibitBonus=i=>tempo(i)?(i>=8?.012:.008):(i>=8?.03:.015)
export const firstVolumeBonus=tier=>tier?.05:.02
export const crestBonus=(c,i)=>{
  const base=tempo(i)?(i>=8?.12:.08):[.07,.10,.14,.16,.18][grade(i)-2]
  return base*(1+.05*Math.min(20,Math.max(0,c.sigils[i]-1)))
}
// 星座以藏品编号关联两册。每组有“收齐后常驻”和“同时佩戴”两档独立效果。
export const STAR_SIGNS=[
  ['云帆座',[0,1,2],['生命',.05],['技能',.11]],
  ['焰灯座',[3,4,5],['攻击',.06],['攻速',.08]],
  ['双星座',[6,7],['技能',.07],['攻击',.16]],
  ['灵兽座',[8,9,10],['生命',.11],['暴击',.06]],
  ['日冕座',[11,12,13],['攻击',.12],['技能',.28]],
  ['归航座',[1,5,11],['攻速',.03],['生命',.24]],
  ['时轮座',[4,7,9],['技能',.07],['攻击',.21]]
]
export const signState=(c,id,worn=c.worn)=>{
  const members=STAR_SIGNS[id][1]
  const missing=members.filter(i=>!c.sigils[i])
  return {missing,lit:!missing.length,linked:!missing.length&&members.every(i=>worn.includes(i))}
}
const blankStats=()=>({攻击:0,生命:0,技能:0,暴击:0,攻速:0})
export function museumBonuses(c,worn=c.worn){
  const display=blankStats(),wear=blankStats(),collection=blankStats(),active=blankStats(),full=blankStats(),total=blankStats()
  c.sigils.forEach((count,i)=>{
    if(!count)return
    const attr=SIGILS[i][2]
    display[attr]+=exhibitBonus(i)
    if(worn.includes(i))wear[attr]+=crestBonus(c,i)
  })
  STAR_SIGNS.forEach(([,,[attr,n],[second,m]],id)=>{
    const {lit,linked}=signState(c,id,worn)
    if(lit)collection[attr]+=n
    if(linked)active[second]+=m
  })
  full.攻击=full.生命=(c.sigils.slice(0,8).every(Boolean)?firstVolumeBonus(0):0)+(c.sigils.slice(8).every(Boolean)?firstVolumeBonus(1):0)
  for(const stat of Object.keys(total)){
    total[stat]=display[stat]+wear[stat]+collection[stat]+active[stat]+full[stat]
  }
  return {display,wear,collection,active,full,total}
}
export function album(c,tier){
  const ids=tier?[8,9,10,11,12,13]:[0,1,2,3,4,5,6,7]
  const complete=Math.min(...ids.map(i=>c.sigils[i]))
  const left=ids.filter(i=>c.sigils[i]===complete)
  return {ids,complete,left,held:ids.length-left.length}
}
export const eligible=(c,tier)=>{
  // 一套内每件先各获得一次，再开始下一套。没有失败品，也不需要补差。
  return album(c,tier).left
}
// 事先列出本次入册的固定页码。旧档若有跳页，会优先补完当前一册。
export function upcoming(c,tier,n=1){
  if(![0,1].includes(tier)||![1,5].includes(n)||tier&&n!==1)return []
  const work={sigils:c.sigils.slice()},pages=[]
  for(let j=0;j<n;j++){
    const id=eligible(work,tier)[0]
    work.sigils[id]++;pages.push(id)
  }
  return pages
}
export function reveal(s,tier,n=1){
  const c=s.chronicle,key=tier?'edicts':'marks'
  if(c[key]<n)return []
  const pages=upcoming(c,tier,n),found=[]
  for(const id of pages){
    c.sigils[id]++;c[key]--;found.push(id)
    if(!c.seen.includes(id))c.seen.push(id)
    if(!c.worn.includes(id)&&c.worn.length<socketCount(s))c.worn.push(id)
    c.reads.unshift(id)
  }
  c.reads=c.reads.slice(0,40)
  return found
}
export const markNames={windmark:'风印',edict:'天穹敕印'}
export const rankedMarks=wins=>wins>0&&wins%5===0?{windmark:2,...(wins%15===0?{edict:1}:{})}:{}
export function markPreview(s,key){
  // 独立于背包、商店、充值和兑换。奖励全部绑定当前存档。
  let marks=0,edicts=0
  if(key==='stage'&&s.stage>0){
    marks=s.stage%5===0?3:1
    edicts=Number(s.stage%20===0)
  }
  if(key==='daily')marks=2
  if(key==='event')marks=3
  if(key==='festival'){marks=4;edicts=1}
  if(key==='tower'&&s.tower>0){
    if(s.tower%3===0)marks=1
    if(s.tower%30===0)edicts=1
  }
  const bonus={}
  if(marks)bonus.windmark=marks
  if(edicts)bonus.edict=edicts
  return bonus
}
export function creditMarks(s,items){
  s.chronicle.marks+=items.windmark||0
  s.chronicle.edicts+=items.edict||0
}
export function markMilestone(s,key){
  const items=markPreview(s,key)
  creditMarks(s,items)
  return items
}
export const ROUTES=[
  ['露华林场','food',1,240000,'林地哨塔',{wood:1100,food:900,coin:800}],
  ['旧王采石场','crystal',18,1200000,'修复石桥',{ore:21,scale:15,star:5}],
  ['天幕观测站','compass',35,7200000,'送达星图',{book:14,star:16,gem:100,elixir:6}]
]
export const medalGoals=[
  ['初试锋芒','前线击败',10,s=>s.chronicle.foes,{elixir:2,star:3}],
  ['春风入鞘','铸造次数',8,s=>s.chronicle.crafted,{coin:2000,wood:850}],
  ['星落万里','前线击败',100,s=>s.chronicle.foes,{gem:160,ticket:3}],
  ['九曜齐聚','招募英雄',9,s=>s.heroes.filter(Boolean).length,{star:70,gem:300}],
  ['晴空之翼','无尽塔层',25,s=>s.tower,{scale:135,ore:70}],
  ['岛屿巡礼','完成派遣',15,s=>s.chronicle.journeys,{star:66,gem:140}],
  ['临海长城','王城等级',30,s=>s.keep,{book:112,ore:170}],
  ['万军之王','消灭魔物',10000,s=>s.stats.kills||0,{gem:600,elixir:100}],
  ['永昼之门','完成主线',240,s=>s.stage,{gem:1200,elixir:240}]
]
export const elixirCost=s=>1+Math.floor(s.chronicle.mastery/4)
export function dispatch(s,id,hero){
  const c=s.chronicle
  if(!ROUTES[id]||!s.heroes[hero]||c.dispatch||s.stage<Math.max(6,ROUTES[id][2]))return false
  const duration=Math.ceil(ROUTES[id][3]*(1-Math.min(.35,s.heroes[hero]*.003)))
  c.dispatch={id,hero,at:s.clock+duration}
  return true
}
export const dispatchYield=(s,id)=>Object.fromEntries(Object.entries(ROUTES[id][5]).map(([k,v])=>[k,Math.round(v*(1+s.keep*.06))]))
export function recall(s){
  const c=s.chronicle
  if(!c.dispatch||s.clock<c.dispatch.at)return
  const {id}=c.dispatch
  c.journeys++
  c.dispatch=null
  return dispatchYield(s,id)
}
