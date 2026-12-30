import test from 'node:test'
import assert from 'node:assert/strict'
import * as W from '../src/world.js'
import {fireCap,BASE_FIRE,fireTimer,INTERVAL,refuel,maxChain,chainCount,pressSize,patrolPrize} from '../src/harbor/progress.js'
import {decodeSave} from '../src/save.js'
import {progressForge} from '../src/chronicle.js'
const port=()=>W.createWorld(1_800_000_000_000)
const reload=s=>decodeSave(JSON.stringify(s),s.clock)
test('采集消耗严格校验，满额无隐形蓄时，跨存档、跨日与时钟回拨都不重复恢复',()=>{
  let s=port()
  W.tick(s,s.clock+INTERVAL*6+30)
  assert.equal(s.harbor.progress,0)
  for(const qty of [0,-2,NaN,1.1,BASE_FIRE+1])assert.equal(W.harvest(s,'plain',qty),null)
  assert.ok(W.harvest(s,'mine',BASE_FIRE))
  assert.equal(s.xp,120)
  assert.equal(s.bag.firepot,0)
  const c=JSON.stringify(s)
  for(const k of ['plain','mine','farm','wood'])assert.equal(W.harvest(s,k),null)
  assert.equal(JSON.stringify(s),c)
  assert.equal(W.tick(s,s.clock+INTERVAL-1).fire,0)
  assert.equal(fireTimer(s),'0:01 +1')
  s=reload(s)
  W.tick(s,s.clock-30_000)
  assert.equal(W.tick(s,s.clock+1).fire,1)
  assert.equal(W.tick(s,s.clock+W.DAY).fire,BASE_FIRE-1)
  W.award(s,{firepot:12})
  assert.equal(W.tick(s,s.clock+W.DAY).fire,0)
  assert.equal(s.bag.firepot,BASE_FIRE+12)
  s.stage=240
  assert.equal(fireCap(s),160)
  assert.equal(W.tick(s,s.clock+W.DAY).fire,160-BASE_FIRE-12)
})
test('首通、巡守、热茶、松炭与灵髓点火各有来源，限量、回档后状态与跨日结算一致',()=>{
  let s=port()
  assert.equal(W.prize(1).firepot,4)
  assert.equal(W.prize(5).firepot,15)
  assert.equal(W.prize(5,false).firepot,undefined)
  assert.equal(refuel(s,0).firepot,18)
  assert.ok(!refuel(reload(s),0))
  assert.ok(!refuel(s,2))
  W.award(s,{wood:1500,food:500,ore:36,elixir:6})
  for(let i=0;i<4;i++)assert.ok(refuel(s,1))
  for(let i=0;i<3;i++)assert.ok(refuel(s,2))
  s=reload(s)
  assert.ok(!refuel(s,1)&&!refuel(s,2))
  let extra=0
  for(let i=0;i<40;i++)extra+=patrolPrize(s).firepot||0
  assert.equal(extra,10)
  assert.equal(patrolPrize(reload(s)),null)
  W.tick(s,s.clock+W.DAY)
  assert.ok(refuel(s,1)&&refuel(s,2)&&refuel(s,0)&&patrolPrize(s))
})
test('旧版迁移和错误拦截，不会将其他材料混作炉火',()=>{
  const s=port()
  delete s.harbor;delete s.bag.firepot
  assert.equal(reload(s).bag.firepot,BASE_FIRE)
  const r=reload(s)
  for(const patch of [{noted:['x','x']},{progress:-100},{progress:INTERVAL},{lights:[9]},{lights:[0,0]}]){
    assert.throws(()=>reload({...r,harbor:{...r.harbor,...patch}}))
  }
})
test('阻塞的新功能目标先引导过关，过关后重回原目标',()=>{
  const s=port()
  for(const [m,gate] of [[8,4],[11,6],[12,8],[13,10]]){
    s.mission=m;s.stage=gate-1
    assert.equal(W.mission(s).go,'story')
    assert.equal(W.mission(s).gate,gate)
    s.stage=gate
    assert.notEqual(W.mission(s).go,'story')
  }
})
test('连战、连锻兼容长期通关开放和体验特权，保留最后几炉',()=>{
  const s=port()
  assert.equal(maxChain(s),0)
  assert.equal(pressSize(s,10),0)
  W.purchase(s,'auto')
  assert.ok(maxChain(s)>=10)
  assert.equal(chainCount(s),0)
  s.settings.chain=true
  assert.equal(chainCount(s),10)
  assert.equal(pressSize(s,40),10)
  s.bag.firepot=8
  assert.equal(pressSize(s,40),3)
  s.harbor.reserve=0
  assert.equal(pressSize(s,10),8)
  s.pay=0;s.purchased=[];s.stage=80;s.auto=false
  s.harbor.batch=50
  assert.equal(chainCount(reload(s)),50)
  for(let i=0;i<8;i++){assert.ok(W.harvest(s));progressForge(s)}
  assert.equal(s.chronicle.crafted,1)
  assert.equal(pressSize(s,10),0)
})


import {lamps,growth,logbook,journalPrize,primary} from '../src/harbor/journal.js'
import {lookup} from '../src/harbor/codex.js'
import {ITEMS,HEROES,TROOPS,PACKS,GEAR,TECH,DRAGONS,FOES} from '../src/content.js'
import {SIGILS,markNames} from '../src/chronicle.js'
test('所有物资、印记、装备、藏品和伙伴都有图鉴与实际来源，不修改进度',async()=>{
  const s=port(),before=JSON.stringify(s)
  const {existsSync}=await import('node:fs')
  const keys=[...Object.keys(ITEMS),...Object.keys(markNames),...PACKS.map(x=>'pack:'+x.id)]
  for(const [kind,all] of Object.entries({hero:HEROES,troop:TROOPS,gear:GEAR,tech:TECH,dragon:DRAGONS,foe:FOES,sigil:SIGILS})){
    keys.push(...all.map((_,i)=>kind+':'+i))
  }
  for(let i=0;i<6;i++)for(let q=0;q<=6;q++)keys.push('armor:'+i+':'+q)
  for(const key of keys){
    const d=lookup(s,key)
    assert.ok(d&&d.name&&d.text&&d.paths.length>0&&d.main&&d.status&&existsSync('assets/art/'+d.pic+'.webp'),key)
    assert.ok(!JSON.stringify(d).includes('undefined'))
  }
  assert.equal(lookup(s,'book').paths.find(t=>t.label==='云海远航').to,'story')
  assert.equal(lookup(s,'__proto__'),null)
  assert.equal(lookup(s,'sigil:20'),null)
  assert.equal(lookup(s,'armor:0:7'),null)
  assert.equal(JSON.stringify(s),before)
})
test('九盏港灯和十二章共三十六枚日志印章可补领、仅一次，后续章节不提前发奖',()=>{
  let s=port()
  assert.equal(growth(s),0)
  assert.equal(primary(s)[1],'go:gather')
  s.bag.firepot=0
  assert.equal(primary(s)[1],'open:furnace')
  s.hunt.clears=20
  assert.ok(!journalPrize(s,'lamp',6)&&!journalPrize(s,'log',5))
  s.stats={taps:5,trained:3,duels:1,raids:1}
  s.heroes.fill(90);s.tower=60;s.keep=20;s.stage=240;s.dragons[0]=8
  s.tripsDone=10;s.sky.medals.fill(7);s.tech.fill(10);s.race.races=12
  s.chronicle.journeys=7;s.chronicle.armor.fill(50);s.chronicle.seen=SIGILS.map((_,i)=>i)
  s.chronicle.sigils.fill(1)
  for(const t of lamps(s)){
    assert.ok(journalPrize(s,'lamp',t.id))
    assert.ok(!journalPrize(s,'lamp',t.id))
  }
  assert.equal(growth(s),3)
  for(let i=0;i<12;i++){
    for(const t of logbook(s,i)){
      assert.ok(t.ready,t.title)
      assert.ok(journalPrize(s,'log',t.id))
      assert.ok(!journalPrize(s,'log',t.id))
    }
  }
  assert.equal(s.harbor.orders.length,36)
  assert.equal(logbook(s,12).length,0)
  assert.equal(journalPrize(s,'log',36),undefined)
  s.sky.medals.fill(0)
  s=reload(s)
  assert.equal(growth(s),3)
  assert.ok(!journalPrize(s,'lamp',0)&&!journalPrize(s,'log',0))
})
