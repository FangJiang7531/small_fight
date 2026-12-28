import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,tick} from '../src/world.js'
import {decodeSave} from '../src/save.js'
import {course,centerAt,ringAt,gradeOf,compare,Race,stamp,MAX_TICKS} from '../src/race/course.js'
import {exportRun,openRun,replayOf,sameCourse} from '../src/race/replay.js'
import {startRace,finishRace,hasTrail,setTrail,freshRace,routeFor} from '../src/race/progress.js'

function account(){
  const s=createWorld(Date.UTC(2026,9,8))
  s.stage=92
  return s
}
function pilot(f,boost=true){
  while(!f.finished)f.step(f.gate?centerAt(f.gate,f.tick,f.x):0,boost)
  return f
}
const save=s=>decodeSave(JSON.stringify(s),s.clock)
test('新手门槛与搭档资格，老存档自动补建竞速档案',()=>{
  const s=account()
  delete s.race
  const r=save(s)
  assert.deepEqual(r.race,freshRace(s.today.day))
  r.stage=19
  assert.equal(startRace(r,0),undefined)
  r.stage=20
  assert.ok(startRace(r,0))
  assert.ok(startRace(r,3))
  for(const id of [1,2,-1,1.2,9])assert.equal(startRace(r,id),undefined)
  assert.equal(startRace(r,0,1),undefined)
  assert.ok(routeFor(createWorld(0),3))
  assert.throws(()=>course(1,16))
  assert.throws(()=>course(-1,0))
})
test('三个常驻赛道与连续 104 个周赛可以靠手动穿环获金牌，不要求养成',()=>{
  const s=account()
  const courses=[0,1,2].map(i=>routeFor(s,i))
  for(let i=0;i<104;i++)courses.push(course(3,2900+i))
  for(const r of courses){
    const f=pilot(new Race(r,0))
    assert.equal(gradeOf(f),3,r.title+' '+r.week)
    assert.ok(f.bursts>1&&f.tick<MAX_TICKS)
    assert.equal(f.splits.length,r.rings)
    assert.equal(f.passed,r.rings)
    assert.ok(f.perfect>r.rings*.75)
    assert.ok(f.longest>=r.gold)
    assert.ok(stamp(f.tick).startsWith('0:'))
  }
})
test('记录按固定步数重演，飞行码只含操作，三种巨龙基础性能一致',()=>{
  const s=account()
  s.dragons=[1,220,999]
  for(const id of [0,1,2,3]){
    const a=pilot(startRace(s,id,0))
    for(const i of [1,2]){
      const b=pilot(startRace(s,id,i))
      assert.equal(compare(a,b),0)
      assert.deepEqual(b.splits,a.splits)
    }
    const code=exportRun(a),ghost=openRun(code)
    assert.equal(exportRun(ghost),code)
    assert.deepEqual(ghost.splits,a.splits)
    assert.ok(sameCourse(ghost,a.route))
    const copy=replayOf(ghost)
    while(!copy.finished)copy.step(-99,true)
    assert.equal(compare(copy,a),0)
    assert.equal(finishRace(s,copy),undefined)
    assert.equal(s.race.races,0)
  }
})
test('分档固定奖品、专属尾迹、同档不重复、提速刷新与跨周封存',()=>{
  const s=account()
  assert.equal(setTrail(s,3),false)
  for(const id of [0,1,2,3]){
    const b=pilot(startRace(s,id),false)
    const bronze=finishRace(s,b)
    assert.equal(bronze.rank,2)
    assert.equal(finishRace(s,b),undefined)
    assert.equal(hasTrail(s.race,id+1),id!==3)
    const a=pilot(startRace(s,id))
    const final=finishRace(s,a)
    assert.equal(final.rank,3)
    assert.ok(final.previous>a.tick&&final.record)
    assert.deepEqual(Object.keys(final.items),['gem','elixir'])
    assert.ok(setTrail(s,id+1))
    const repeat=finishRace(s,pilot(startRace(s,id)))
    assert.deepEqual(repeat.items,{})
    assert.equal(repeat.record,false)
    assert.deepEqual(save(s).race,s.race)
  }
  assert.equal(s.race.crowns,1)
  const f=pilot(startRace(s,3))
  const old=s.race.week
  tick(s,s.clock+7*86400000)
  assert.equal(s.race.week,old+1)
  assert.ok(s.race.records.slice(0,3).every(Boolean))
  assert.equal(s.race.medals[3],0)
  assert.equal(s.race.records[3],'')
  assert.equal(finishRace(s,f).expired,true)
  assert.ok(!sameCourse(f,routeFor(s,3)))
  assert.equal(s.race.trail,4)
  assert.deepEqual(save(s).race,s.race)
})
test('漂移折返、左右分支、无操作减速与精准窗口',()=>{
  const r=course(2)
  const fork=r.gates.find(g=>g.fork),g=r.gates.find(g=>g.amplitude)
  assert.equal(centerAt(fork,3,-1),-35)
  assert.equal(centerAt(fork,2,1),35)
  assert.equal(ringAt(g,90),ringAt(g,270))
  const f=new Race(r,1)
  while(!f.finished)f.step(-100,false)
  assert.equal(gradeOf(f),0)
  assert.ok(f.tick>r.length*60/40)
  assert.ok(f.tick<MAX_TICKS)
  assert.equal(f.passed,openRun(exportRun(f)).passed)
})
test('无效录影、残片、超长、错误赛道或未解锁搭档均被拒绝',()=>{
  const s=account(),f=pilot(startRace(s,1)),code=exportRun(f)
  for(const bad of [undefined,'','FW1.1.0.0.gAE',code+'a',code.slice(0,-4),code.repeat(500),code.replace('.1.0.', '.1.9.'),code+'AA',code.replace('.0.0.', '.0.7.')])assert.throws(()=>openRun(bad))
  assert.throws(()=>exportRun(startRace(s,0)))
  finishRace(s,f)
  const saved=structuredClone(s)
  for(const change of [r=>r.records[1]=code.slice(0,30),r=>r.records[1]=code.replace('.0.0.','.0.2.'),r=>r.pilot=2,r=>r.trail=4,r=>r.week+=1,r=>r.records.reverse(),r=>r.medals[1]=1]){
    const copy=structuredClone(saved)
    change(copy.race)
    assert.throws(()=>save(copy))
  }
})
