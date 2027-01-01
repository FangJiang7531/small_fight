import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,DAY} from '../src/world.js'
import {decodeSave} from '../src/save.js'
import {RUNS,medals,daily,evolved,available,setup} from '../src/watch/book.js'
import {WatchRun,rewind,DODGE,NOVA,MOVE,PICK} from '../src/watch/run.js'
import {startWatch,remember,settleWatch} from '../src/watch/progress.js'

const restore=s=>decodeSave(JSON.stringify(s))
const choices=[[0,4,0,1,1,2,1,4,4,5],[1,2,1,1,4,2,5,2,0,0],[3,3,3,4,4,0,0,5,2,2]]
function input(b,style=0){
  const t=b.tick
  if(b.stage==='choose')assert.equal(b.command(PICK,choices[style][b.level]),true)
  if(t%4===0){
    const x=180+117*Math.sin(t/55),y=265+148*Math.cos(t/55)
    b.command(MOVE,(x-b.p.x)*4,(y-b.p.y)*4)
    if(b.dash<=0&&b.risks.some(v=>v.at-t<5))b.command(DODGE)
  }
  if(b.energy>=100)b.command(NOVA)
  b.step()
}
function finish(b,style=0){
  while(b.ready||b.stage==='choose')input(b,style)
  return b
}
const snapshot=b=>JSON.stringify({tick:b.tick,p:b.p,stage:b.stage,arts:b.arts,mobs:b.mobs,skills:b.skills,shots:b.shots,
  kills:b.kills,damage:b.damage,energy:b.energy,risk:b.risks,xp:b.xp})

test('逐风巡夜 · 初次解锁、旧档兼容、兵法进阶、首次奖励与次日轮换',()=>{
  const old=createWorld(Date.now()-2*DAY)
  delete old.watch
  const s=restore(old)
  assert.equal(startWatch(s,0,0),null)
  s.stage=1
  assert.equal(startWatch(s,1,0),null)
  assert.equal(startWatch(s,0,1),null)
  const b=startWatch(s,0,0)
  assert.ok(b)
  assert.equal(available(s,2),false)
  assert.equal(b.command(PICK,0),false)
  assert.equal(b.command(NOVA),false)
  assert.equal(b.command(DODGE),true)
  assert.equal(b.command(DODGE),false)
  finish(b)
  assert.equal(b.stage,'won')
  assert.ok(evolved(b.arts,0))
  assert.ok(evolved(b.arts,1))
  const first=settleWatch(s,b)
  assert.equal(first.earned,7);assert.equal(first.contract,true)
  const f=s.bag.firepot
  assert.equal(settleWatch(s,b),undefined)
  const again=finish(startWatch(s,0,0))
  assert.deepEqual(settleWatch(s,again).items,{})
  assert.equal(s.bag.firepot,f)
  s.today.day++;s.clock+=DAY
  const next=finish(startWatch(s,0,0))
  assert.equal(settleWatch(s,next).contract,true)
  assert.equal(s.bag.firepot,f+8)
  assert.equal(restore(s).watch.wins,3)
})

test('逐风巡夜 · 同一次战斗多次断点与选择页刷新，重放后敌人、碰撞、伤害和技能一致',()=>{
  let s=createWorld();s.stage=41
  let b=startWatch(s,0,0),n=0
  for(;b.ready||b.stage==='choose';){
    if(b.tick%79===0||b.stage==='choose'){
      assert.ok(remember(s,b))
      const state=snapshot(b)
      s=restore(s);b=startWatch(s,0,0)
      assert.equal(snapshot(b),state);n++
    }
    input(b)
  }
  assert.ok(n>10&&b.stars)
  assert.equal(remember(s,b),false)
  assert.ok(settleWatch(s,b))
  assert.equal(s.watch.active,null)
})

test('逐风巡夜 · 十二站三条技能路线与三种巨龙均可完成，星章、胜利次数和今日目标可持久化',()=>{
  for(let i=0;i<3;i++){
    const s=createWorld();s.stage=80;s.keep=13;s.heroes[0]=54;s.gear.fill(14)
    s.dragons.fill(1);s.dragon=i
    const route=daily(s)
    for(const m of RUNS){
      const b=startWatch(s,m.id,0)
      assert.ok(b)
      assert.equal(b.dragon,i)
      assert.equal(b.m.id,m.id)
      finish(b,i)
      assert.equal(b.stars,7,m.name+' 路线 '+i+' 击退 '+b.kills+' 受击 '+b.hits)
      const report=settleWatch(s,b)
      assert.equal(report.earned,7)
      assert.equal(daily(s),route)
    }
    const saved=restore(s)
    assert.equal(saved.watch.wins,12)
    assert.equal(medals(saved.watch),36)
    assert.ok(saved.watch.delivered)
  }
})

test('逐风巡夜 · 无效行动拒绝重演，损坏的断点禁止载入，退出和失败不发奖励',()=>{
  const s=createWorld();s.stage=80
  const b=startWatch(s,0,0)
  assert.equal(b.command(MOVE,Infinity,0),false)
  input(b)
  assert.ok(remember(s,b))
  for(const apply of [w=>w.records[2].mark=7,w=>w.active.max+=100,w=>w.active.pct+=999,w=>w.active.tick+=1e4,w=>w.active.log.push([0,1,0,500])]){
    const other=structuredClone(s);apply(other.watch)
    assert.throws(()=>restore(other),/巡夜/)
  }
  assert.equal(rewind({...b.save(),log:[[0,3,0,0]]}),null)
  assert.equal(settleWatch(s,b),undefined)
  assert.equal(s.watch.wins,0)
  const empty=new WatchRun(setup(s,11,0))
  while(empty.ready||empty.stage==='choose'){
    if(empty.stage==='choose')empty.command(PICK,choices[0][empty.level])
    empty.step()
  }
  assert.equal(empty.stage,'lost')
  const before=structuredClone(s.bag)
  s.watch.active={id:11}
  assert.deepEqual(settleWatch(s,empty).items,{})
  assert.deepEqual(before,s.bag)
})


test('逐风巡夜 · 九位领队均能从存档接手，保留自动施法和所有初始武技',()=>{
  const launches=[0,4,1,0,5,4,3,2,0]
  for(const [pilot,id] of launches.entries()){
    const s=createWorld();s.stage=80;s.heroes.fill(4);s.watch.autoCast=true
    const b=startWatch(s,0,pilot)
    assert.deepEqual(b.arts,Array.from({length:6},(_,i)=>i===id?1:0))
    b.command(DODGE)
    assert.equal(b.dash,pilot===5?60:104)
    for(let i=0;i<54;i++)b.step()
    remember(s,b)
    const loaded=restore(s)
    assert.ok(loaded.watch.autoCast)
    assert.equal(snapshot(startWatch(loaded,0,pilot)),snapshot(b))
  }
})
test('逐风巡夜 · 同帧连续拖动和切换方向不能破坏断点，存档兼容无开关的旧记录',()=>{
  const s=createWorld();s.stage=1
  const b=startWatch(s,0,0)
  for(let t=0;t<68;t++){
    for(let n=0;n<50;n++)b.command(MOVE,100-n,-n)
    b.command(MOVE,0,0)
    if(t===0)assert.ok(b.command(DODGE))
    b.step()
  }
  assert.ok(remember(s,b))
  delete s.watch.autoCast
  const loaded=restore(s)
  assert.equal(loaded.watch.autoCast,false)
  assert.equal(snapshot(startWatch(loaded,0,0)),snapshot(b))
})
