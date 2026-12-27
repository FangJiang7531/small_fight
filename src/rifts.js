// 三座星门共用一份按北京时间周一轮换的日历。挑战条件、永久纪录与本周进度分开存。
export const GATES=[
  {name:'冰镜之门',gate:45,cover:'frostline',field:'tundra',leader:13,foes:[8,3,4,5,2],gem:'ice',effect:'凝霜',detail:'冻结敌军 2 秒，为我方全体附加 12% 护盾。',loss:'近战先锋被冻住'},
  {name:'烬羽之门',gate:60,cover:'caldera',field:'ember',leader:14,foes:[6,7,9,1,5],gem:'flame',effect:'焚风',detail:'引爆全场火焰，对每个敌人追加持续灼烧。',loss:'敌军获得短暂战吼'},
  {name:'天极之门',gate:80,cover:'starpalace',field:'arena',leader:15,foes:[3,5,10,11,7],gem:'cre7',effect:'溯光',detail:'全军恢复 16% 生命，英雄和龙的技能提前 3 秒。',loss:'敌军获得护盾'}
]
export const PACTS=[
  ['铁骨','守军生命 +38%',45,1,'shield'],
  ['增援','每波增加 5 名敌军',60,1,'u2'],
  ['枯萎','治疗量减少 75%',80,2,'cre2'],
  ['狂怒','守军攻击 +45%',100,2,'rage'],
  ['迟滞','技能冷却延长 60%',140,2,'cre4'],
  ['逆鳞','首领生命 +120%，每波都有首领',180,3,'m15']
]
export const CONSTELLATIONS=[
  ['破军','攻击','blade',.055,'开场怒气 +20','雷霆消耗降至 80'],
  ['长城','生命','guard',.065,'开场护盾 14%','每波后额外恢复 8% 生命'],
  ['天琴','技能','cre2',.012,'起手技能冷却缩短 35%','所有主动技冷却缩短 12%']
]
export const WEEKLY=[
  [3,{book:8,scale:30,elixir:4}],
  [9,{gem:160,star:25,ore:100}],
  [18,{gem:350,elixir:16,book:30,ticket:5}],
  [30,{gem:520,elixir:30,book:50,star:80}]
]
export const weeklyKey=day=>Math.floor((day+3)/7)
const triad=()=>[0,0,0]
const sum=a=>a[0]+a[1]+a[2]
const within=(v,max=1e9)=>Number.isSafeInteger(v)&&v>=0&&v<=max
export const freshRift=day=>({week:weeklyKey(day),best:triad(),record:triad(),pacts:triad(),stars:triad(),wins:0,hits:0,claims:0,crowned:false})
export const totalPoints=s=>s.stage<60?0:Math.min(60,sum(s.rift.record)+Math.floor(s.stage/20)-2)
export const pointsLeft=s=>totalPoints(s)-sum(s.rift.stars)
export const weeklyScore=s=>sum(s.rift.best)
export const activeMask=(s,id)=>PACTS.reduce((m,[,,gate],i)=>s.stage>=gate&&s.rift.pacts[id]&(1<<i)?m|(1<<i):m,0)
export function syncRift(s){
  const w=weeklyKey(s.today.day)
  if(w<=s.rift.week)return
  s.rift.week=w;s.rift.best=triad();s.rift.claims=0
}
export function loadRift(s,r){
  s.rift=freshRift(s.today.day)
  if(r==null)return
  const check=ok=>{if(!ok)throw Error('星门进度无效')}
  check(within(r.week,weeklyKey(s.today.day))&&within(r.claims,15)&&within(r.wins)&&within(r.hits))
  for(const [k,max] of [['best',13],['record',13],['pacts',63],['stars',20]]){
    check(Array.isArray(r[k])&&r[k].length===3&&r[k].every(n=>within(n,max)))
    s.rift[k]=r[k].slice()
  }
  const ceiling=2+PACTS.reduce((n,[,,gate,value])=>n+(s.stage>=gate?value:0),0)
  check(s.rift.record.every((n,i)=>n>=s.rift.best[i]&&n<=ceiling&&(!n||s.stage>=GATES[i].gate))&&pointsLeft(s)>=0)
  check(s.rift.pacts.every((mask,i)=>mask===activeMask(s,i)&&(!mask||s.stage>=GATES[i].gate)))
  check(WEEKLY.every(([need],i)=>!(r.claims&(1<<i))||weeklyScore(s)>=need))
  check(typeof r.crowned==='boolean'&&(!r.crowned||s.rift.record.every(n=>n>=8)))
  Object.assign(s.rift,{week:r.week,claims:r.claims,wins:r.wins,hits:r.hits,crowned:!!r.crowned})
  syncRift(s)
}
export function shiftStars(s,index,amount){
  if(!within(index,2)||![-1,1].includes(amount)||s.stage<60)return false
  const v=s.rift.stars[index]+amount
  if(!within(v,20)||amount>pointsLeft(s))return false
  s.rift.stars[index]=v
  return true
}
export function togglePact(s,id,index){
  if(!within(id,2)||!within(index,5)||s.stage<GATES[id].gate||s.stage<PACTS[index][2])return false
  s.rift.pacts[id]^=1<<index
  return true
}
export function weeklyClaim(s,i){
  syncRift(s)
  if(!within(i,WEEKLY.length-1)||s.rift.claims&(1<<i)||weeklyScore(s)<WEEKLY[i][0])return
  s.rift.claims|=1<<i
  return {...WEEKLY[i][1]}
}
export const pactValue=mask=>PACTS.reduce((n,p,i)=>n+(mask&(1<<i)?p[3]:0),0)
export function portal(s,id){
  if(!within(id,2)||s.stage<GATES[id].gate)return
  const week=weeklyKey(s.today.day)
  return {id,week,mask:activeMask(s,id),weather:(week+2*id)%5,seed:(week*91+1437*id+19)>>>0}
}
export function finishRift(s,b){
  const r=s.rift,{week,id,mask}=b.portal
  syncRift(s)
  r.hits+=b.captures
  if(!b.won)return {stars:0,gain:0,reason:'失败不消耗次数，可降低契约难度。'}
  r.wins++
  const stars=1+pactValue(mask)+Number(b.captures>=2)
  const record=r.record[id],before=r.best[id]
  const gain=Math.max(0,stars-record)
  r.record[id]=Math.max(record,stars)
  // 跨周的战斗记入生涯。新一周需要重新挑战相应的天气。
  const current=week===r.week
  if(current)r.best[id]=Math.max(before,stars)
  const reason=!current?'已跨周，仅记录生涯':stars>before?'本周最佳提升 '+(stars-before)+' 星':'本周最佳 '+before+' 星'
  return {stars,gain,reason}
}
export function crownRift(s){
  if(s.rift.crowned||s.rift.record.some(n=>n<8))return false
  s.rift.crowned=true
  s.chronicle.edicts++
  return true
}

// 下面的战斗规则只接收已选定的门、契约和天气。联机统一军阶不会携带它们。
export function riftSpec(base,p){
  const g=GATES[p.id],flag=p.mask
  const crowd=flag&2?5:0
  const total=Array.from({length:4},(_,i)=>Math.min(32,base.total[0]+i)+crowd+Number(i===3||!!(flag&32)))
  const mult=1+p.id*.14
  return {...base,total,waves:4,time:90,field:g.field,boss:true,leader:g.leader,foes:g.foes,
    hp:Math.ceil(base.hp*mult*(flag&1?1.38:1)),atk:Math.ceil(base.atk*mult*(flag&8?1.45:1))}
}
export function showCore(b){
  const id=b.portal.id
  const points=[[77,385],[342,335],[85,271],[333,439]]
  const [x,y]=points[(b.wave+id-1)%4]
  b.core={x,y,until:b.clock+3.6,icon:GATES[id].gem}
}
export function touchCore(b,x,y){
  const c=b.core
  if(!c||b.won!==null||!Number.isFinite(x)||!Number.isFinite(y)||b.clock>=c.until||(c.x-x)**2+(c.y-y)**2>48**2)return false
  b.captures++;b.core=null
  const g=GATES[b.portal.id]
  const friends=b.fronts[0].filter(u=>u.hp>0)
  const hero=friends.filter(u=>u.type==='h').sort((a,b)=>b.atk-a.atk)[0]||friends[0]
  if(!hero)return true
  b.rage=Math.min(b.rageCap,b.rage+12)
  if(b.portal.id===0){
    for(const u of b.fronts[1])b.freeze(u,2)
    for(const u of friends)b.shield(u,.12)
  }else if(b.portal.id===1){
    for(const u of b.fronts[1]){b.hit(hero,u,1.55,true);b.ignite(hero,u)}
  }else{
    for(const u of friends){b.heal(hero,u,u.max*.16);u.skillCD=Math.max(0,u.skillCD-3)}
  }
  b.emit('pulse',{x:c.x,y:c.y,r:130,ink:['#8beaff','#ffb459','#f6cf7a'][b.portal.id]})
  b.emit('cast',{a:hero,id:10,icon:g.gem,name:g.effect+' · 星核 '+b.captures,x:c.x,y:c.y,all:true})
  return true
}
export function expireCore(b){
  if(!b.core||b.clock<b.core.until)return
  const c=b.core;b.core=null
  if(!b.fronts[1].length)return
  if(b.portal.id===0){
    for(const u of b.fronts[0])if(u.range<=100)b.freeze(u,1.25)
  }else if(b.portal.id===1)b.banners[1]=b.clock+3
  else for(const u of b.fronts[1])b.shield(u,.18)
  b.emit('pulse',{x:c.x,y:c.y,r:85,ink:'#ee6078'})
}
