// 运行 node --test tests/rift.test.mjs。固定日期与阵容，测试不读取用户进度。
import test from 'node:test'
import assert from 'node:assert/strict'
import * as R from '../src/rifts.js'
import * as W from '../src/world.js'
import {Battle,DT} from '../src/battle.js'
import {beginBattle,competitive,settle} from '../src/modes.js'
import {decodeSave} from '../src/save.js'

const sunday=Date.parse('2027-01-31T23:59:50+08:00')
const monday=sunday+10000
function ready(stage=240){
  const s=W.createWorld(sunday)
  s.stage=stage;s.keep=105
  s.army=[6,6,6,6,6,6];s.trained.fill(140)
  s.heroes.fill(448);s.dragons.fill(200);s.team=[7,2,0]
  s.gear=[120,120,120,120];s.stars.fill(7)
  return s
}
const start=(s,id=0,options)=>beginBattle(s,'rift',{id,...options})
function advance(b,until){
  while(b.won===null&&!until(b)){
    b.step()
    assert.ok(b.frame<=Math.ceil(b.limit/DT)+2,'战斗未在规定时间内结束')
  }
  return b
}
function play(b,reaction=0,quota=4){
  return advance(b,v=>{
    if(v.core&&v.captures<quota&&v.core.until-v.clock<=3.6-reaction){
      assert.ok(v.tap(v.core.x,v.core.y))
    }
    return false
  })
}
function roundTrip(s,now=s.clock){return decodeSave(JSON.stringify(s),now)}
test('星门按主线开放，契约分门保存，低阶段不能提前启用',()=>{
  const s=ready(44)
  for(const [i,gate] of R.GATES.entries()){
    s.stage=gate.gate-1
    assert.equal(start(s,i),undefined)
    assert.equal(R.togglePact(s,i,0),false)
    s.stage++
    const b=start(s,i)
    assert.equal(b.field,gate.field)
    assert.equal(b.spec.leader,gate.leader)
    assert.equal(b.spec.waves,4)
    assert.equal(b.limit,90)
  }
  for(const [i,pact] of R.PACTS.entries()){
    s.stage=pact[2]-1
    assert.equal(R.togglePact(s,0,i),false)
    s.stage++
    assert.ok(R.togglePact(s,0,i))
    assert.equal(R.activeMask(s,0),2**(i+1)-1)
    assert.equal(R.activeMask(s,1),0)
  }
  assert.equal(R.pactValue(63),11)
  assert.equal(R.togglePact(s,3,3),false)
  assert.equal(R.togglePact(s,0,6),false)
  assert.equal(start(s,-1),undefined)
  assert.equal(start(s,3),undefined)
  assert.equal(start(s,1.5),undefined)
  assert.deepEqual(roundTrip(s).rift,s.rift)
})
test('双核目标在三倍速下仍有操作时间，触碰一次只计一次，过期不计',()=>{
  for(let id=0;id<3;id++){
    const s=ready(240)
    // 模拟技能压倒性的末期阵容，按三倍速下 0.85 秒反应时间点亮。
    const b=play(start(s,id),.85*3,2)
    assert.ok(b.won)
    assert.equal(b.captures,2)
    assert.equal(b.kills,b.total)
    const r=settle(s,b)
    assert.equal(r.items.book,12)
    assert.equal(s.rift.record[id],2)
    assert.equal(s.rift.hits,2)
    assert.equal(s.rift.wins,1)
    const done=JSON.stringify(s)
    assert.equal(settle(s,b),undefined)
    assert.equal(JSON.stringify(s),done)
    assert.equal(b.tap(0,0),false)
    const miss=play(start(s,id),0,0)
    assert.ok(miss.won)
    assert.equal(miss.captures,0)
    assert.deepEqual(settle(s,miss).items,{})
    assert.equal(s.rift.record[id],2)
    assert.equal(s.rift.best[id],2)
    assert.equal(s.rift.wins,2)
  }
})
test('星核的冰冻与护盾、焚风与灼烧、溯光治疗与技能冷却分别生效',()=>{
  const s=ready()
  for(let id=0;id<3;id++){
    const b=advance(start(s,id),v=>!!v.core)
    const {x,y,until}=b.core
    assert.equal(R.touchCore(b,NaN,y),false)
    assert.equal(R.touchCore(b,x+100,y+100),false)
    const lead=b.fronts[0].find(u=>u.type==='h')
    lead.hp=Math.floor(lead.max/2)
    const health=lead.hp
    lead.skillCD=5
    const first=b.fronts[1][0],hp=first.hp
    assert.ok(b.tap(x,y))
    assert.equal(b.captures,1)
    assert.equal(R.touchCore(b,x,y),false)
    if(id===0){
      assert.ok(lead.barrier>=lead.max*.12)
      assert.equal(first.frozen,2)
    }else if(id===1){
      assert.ok(first.hp<hp)
      assert.ok(first.burn>0)
    }else{
      assert.equal(lead.hp-health,Math.ceil(lead.max*.16))
      assert.equal(lead.skillCD,2)
    }
    const expired=advance(start(s,id),v=>!!v.core)
    expired.clock=until
    assert.equal(R.touchCore(expired,x,y),false)
    R.expireCore(expired)
    assert.equal(expired.core,null)
    assert.equal(expired.captures,0)
    if(id===0)assert.ok(expired.fronts[0].some(u=>u.frozen>0))
    if(id===1)assert.equal(expired.banners[1],expired.clock+3)
    if(id===2)assert.ok(expired.fronts[1][0].barrier>0)
  }
})
test('六契约独立生效，失败无奖励，生涯只发放新增星数',()=>{
  const s=ready(),plain=start(s)
  s.rift.pacts[0]=63
  const b=start(s)
  assert.equal(b.spec.hp,Math.ceil(plain.spec.hp*1.38))
  assert.equal(b.spec.atk,Math.ceil(plain.spec.atk*1.45))
  assert.deepEqual(b.spec.total,plain.spec.total.map((n,i)=>n+(i===3?5:6)))
  const u=b.fronts[0][0]
  assert.equal(u.skillMax,plain.fronts[0][0].skillMax*1.6)
  u.hp-=200
  b.heal(u,u,100)
  assert.equal(u.max-u.hp,175)
  const first=advance(b,v=>v.wave===1)
  assert.ok(first.boss)
  const lost=W.createWorld(sunday)
  lost.stage=200;lost.rift.pacts[1]=63
  const failure=play(start(lost,1),0,0)
  assert.equal(failure.won,false)
  assert.deepEqual(settle(lost,failure).items,{})
  assert.equal(lost.rift.wins,0)
  assert.equal(R.weeklyScore(lost),0)
  s.rift.pacts[0]=0
  const firstRun=settle(s,play(start(s)))
  assert.equal(firstRun.items.star,20)
  s.rift.pacts[0]=1
  const improved=settle(s,play(start(s)))
  assert.equal(improved.items.star,10)
  const repeat=settle(s,play(start(s)))
  assert.deepEqual(repeat.items,{})
  assert.equal(s.rift.record[0],3)
})
test('逐星激活常驻节点，随时返还，联机统一阵容不使用个人星图',()=>{
  const s=ready(59)
  assert.equal(R.shiftStars(s,0,1),false)
  s.stage=60
  assert.equal(R.totalPoints(s),1)
  assert.equal(R.shiftStars(s,0,1),true)
  assert.equal(R.shiftStars(s,0,1),false)
  assert.equal(R.shiftStars(s,0,-1),true)
  assert.equal(R.shiftStars(s,0,-1),false)
  assert.equal(R.shiftStars(s,2,2),false)
  s.stage=460
  s.rift.record=[13,13,13]
  const before=beginBattle(s,'story',{seed:1})
  for(let i=0;i<3;i++){
    for(let j=0;j<20;j++)assert.ok(R.shiftStars(s,i,1))
    assert.equal(R.shiftStars(s,i,1),false)
  }
  assert.equal(R.totalPoints(s),60)
  assert.equal(R.pointsLeft(s),0)
  const after=beginBattle(s,'story',{seed:1})
  assert.equal(after.rage,60)
  assert.equal(after.rageCap,80)
  const a=after.fronts[0][0],o=before.fronts[0][0]
  assert.ok(a.max>o.max&&a.atk>o.atk&&a.spell>o.spell)
  assert.ok(a.barrier>=a.max*.14)
  assert.equal(a.skillCD,o.skillCD*.65)
  assert.equal(a.skillMax,o.skillMax*.88)
  const common=competitive(W.lineup(s))
  assert.equal(common.constellation,undefined)
  const arena=new Battle({player:common,opponent:common,mode:'arena'})
  assert.equal(arena.rageCap,100)
  assert.equal(arena.rage,40)
  assert.equal(arena.fronts[0][0].barrier,0)
  assert.deepEqual(roundTrip(s).rift,s.rift)
})
test('周常单次领取，跨北京时间周一进度重置，星图与生涯不清空',()=>{
  const s=ready()
  assert.equal(R.weeklyClaim(s,0),undefined)
  s.rift.best=[13,11,9]
  s.rift.record=s.rift.best.slice()
  s.rift.stars=[3,2,1]
  s.rift.pacts=[63,33,12]
  for(const [i,[,prize]] of R.WEEKLY.entries()){
    assert.deepEqual(R.weeklyClaim(s,i),prize)
    assert.equal(R.weeklyClaim(s,i),undefined)
  }
  assert.equal(s.rift.claims,15)
  assert.equal(R.weeklyClaim(s,4),undefined)
  assert.equal(R.weeklyClaim(s,-1),undefined)
  s.today.login=true
  const copy=roundTrip(s,monday)
  const current=R.portal(s,1)
  W.tick(copy,monday)
  assert.equal(copy.rift.week,current.week+1)
  assert.equal(R.weeklyScore(copy),0)
  assert.equal(copy.rift.claims,0)
  assert.equal(copy.today.login,false)
  assert.deepEqual(copy.rift.pacts,s.rift.pacts)
  assert.deepEqual(copy.rift.record,s.rift.record)
  assert.deepEqual(copy.rift.stars,s.rift.stars)
  assert.notEqual(R.portal(copy,1).weather,current.weather)
  assert.equal(R.weeklyClaim(copy,0),undefined)
  W.tick(copy,sunday)
  assert.equal(copy.rift.week,current.week+1)
})
test('周日出战周一结算只记录生涯，三门成就永久仅一次',()=>{
  const s=ready()
  s.rift.pacts=[15,15,15]
  assert.equal(R.crownRift(s),false)
  const pending=play(start(s,0))
  W.tick(s,monday)
  const r=settle(s,pending)
  assert.match(r.extra,/跨周/)
  assert.equal(s.rift.record[0],8)
  assert.equal(s.rift.best[0],0)
  for(let i=1;i<3;i++){
    const result=settle(s,play(start(s,i)))
    assert.ok(result.win)
    assert.equal(s.rift.record[i],8)
  }
  assert.equal(R.weeklyScore(s),16)
  assert.ok(R.crownRift(s))
  assert.equal(s.chronicle.edicts,1)
  assert.equal(R.crownRift(s),false)
  const next=roundTrip(s)
  assert.equal(R.crownRift(next),false)
  assert.equal(next.chronicle.edicts,1)
})
test('星门旧档兼容，错误星点、契约和超前周次被拒绝',()=>{
  const s=ready()
  const expected=R.freshRift(s.today.day)
  delete s.rift
  assert.deepEqual(roundTrip(s).rift,expected)
  for(const bad of [{stars:[20,20,20]},{stars:[-1,0,0]},{record:[14,0,0]},{record:[1,1]},{best:[2,0,0]},{pacts:[64,0,0]},{week:expected.week+1}]){
    s.rift={...expected,...bad}
    assert.throws(()=>roundTrip(s),/星门/)
  }
  s.stage=45
  for(const bad of [{record:[4,0,0]},{pacts:[2,0,0]},{pacts:[0,1,0]},{claims:1},{crowned:true}]){
    s.rift={...expected,...bad}
    assert.throws(()=>roundTrip(s),/星门/)
  }
})
test('只读回放不会产生星核、战果、任务或物资变更',()=>{
  const s=ready(),snapshot=JSON.stringify(s)
  const replay=play(start(s,0,{replayOnly:true}),0,0)
  assert.ok(replay.won)
  assert.equal(settle(s,replay),undefined)
  assert.equal(JSON.stringify(s),snapshot)
})
