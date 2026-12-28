import test from 'node:test'
import assert from 'node:assert/strict'
import {Flight,STEP,CORE} from '../src/sky/flight.js'
import {ROUTES,canFly,favor,skyStars,freshSky} from '../src/sky/chart.js'
import {startFlight,settleFlight,flightPower} from '../src/sky/progress.js'
import {createWorld} from '../src/world.js'
import {decodeSave} from '../src/save.js'

const veteran=()=>{
  const s=createWorld()
  s.stage=240;s.dragons=[5,8,10]
  return s
}
const restore=s=>decodeSave(JSON.stringify(s))
test('三域各十二站，前序航站和主线分别把关，未唤醒的龙不可巡空',()=>{
  const s=createWorld()
  assert.equal(ROUTES.length,36)
  assert.equal(new Set(ROUTES.map(r=>r.name)).size,36)
  assert.equal(canFly(s,0),false)
  s.stage=11
  assert.equal(canFly(s,0),true)
  assert.equal(startFlight(s,0,1),undefined)
  assert.equal(startFlight(s,0,0).dragon,0)
  s.stage=240
  assert.equal(canFly(s,12),true)
  assert.equal(canFly(s,24),true)
  for(const id of [1,36,-1,2.1,'0'])assert.equal(canFly(s,id),false)
  assert.equal(favor(s,0),0)
  assert.equal(flightPower(s,0),1)
  s.dragons[0]=98;s.bond.xp[0]=174
  assert.equal(flightPower(s,0),1.4)
})
test('目标星标按并集补齐，重复结算、撤退、未完成首领均无奖励',()=>{
  const s=veteran()
  const run=(win,kills,hits,score)=>{
    const f=startFlight(s,0,2)
    assert.equal(settleFlight(s,f),undefined)
    Object.assign(f,{won:win,kills,hits,score})
    const r=settleFlight(s,f)
    assert.equal(settleFlight(s,f),undefined)
    return r
  }
  const a=structuredClone(s.bag)
  assert.deepEqual(run(false,99,0,1200).items,{})
  assert.deepEqual(s.bag,a)
  const first=run(true,ROUTES[0].required,ROUTES[0].hitLimit+1,3810)
  assert.equal(first.earned,3)
  assert.equal(first.bond.gain,8)
  assert.equal(first.total,2)
  assert.equal(s.dragon,0)
  assert.equal(s.sky.preferred,2)
  assert.equal(favor(s,0),1)
  const second=run(true,5,0,2200)
  assert.deepEqual(second.items,{book:6})
  assert.equal(second.earned,4)
  assert.equal(second.total,3)
  assert.equal(second.record,false)
  const before=structuredClone(s.bag)
  const repeat=run(true,ROUTES[0].required+1,0,4900)
  assert.deepEqual(repeat.items,{})
  assert.deepEqual(before,s.bag)
  assert.equal(repeat.record,true)
  assert.equal(skyStars(s),3)
  assert.equal(s.bond.xp[2],10)
  assert.deepEqual(restore(s).sky,s.sky)
  assert.equal(s.sky.best[0],4900)
})
test('旧档补齐航图。伪造的航站进度、遗漏首胜星和异常搭档会被拒绝',()=>{
  const s=veteran()
  delete s.sky
  assert.deepEqual(restore(s).sky,freshSky())
  s.sky=freshSky()
  for(const bad of [{preferred:3},{medals:[]},{best:[0]},{preferred:-1}]){
    assert.throws(()=>restore({...s,sky:{...s.sky,...bad}}),/巡空/)
  }
  for(const [i,m] of [[0,2],[0,8],[1,1],[22,7]]){
    s.sky=freshSky();s.sky.medals[i]=m;s.sky.best[i]=230
    assert.throws(()=>restore(s),/航线/)
  }
})

test('所有航站和巨龙组合都能以基础属性使用助飞，不依赖帧率或现实时间',()=>{
  for(const r of ROUTES)for(const d of [0,1,2]){
    const f=new Flight(r,d,1)
    f.assist=true
    while(f.won===null&&f.time<=f.limit+STEP)f.step()
    assert.equal(f.won,true,r.name+' / '+d)
    assert.ok(f.kills>=r.required)
    assert.ok(f.casts>0&&f.p.hp>0)
    assert.ok(Number.isFinite(f.score)&&f.score>0)
    const old=f.tick;f.step()
    assert.equal(f.tick,old)
  }
})
test('发射判定、擦翼、护盾和受击保护。飞行边界内精确移动',()=>{
  const f=new Flight(ROUTES[0],1)
  f.move(500,0);assert.equal(f.p.dx,396);assert.equal(f.p.dy,220)
  f.move(NaN,100);assert.equal(f.p.dx,396)
  f.move(f.p.x,f.p.y)
  const orb=dx=>({x:f.p.x+dx,y:f.p.y,r:7,vx:0,vy:0,age:0})
  f.orbs=[orb(CORE+9)];f.step()
  assert.equal(f.hits,0)
  f.p.shield=true
  f.orbs=[orb(0),orb(0)];f.step()
  assert.equal(f.p.shield,false)
  assert.equal(f.p.hp,6)
  f.p.guard=0
  f.orbs=[orb(0),orb(0)];f.step()
  assert.equal(f.p.hp,5);assert.equal(f.hits,1)
})
test('龙息有充能门槛，焚烧、凝时、恢复有不同效果',()=>{
  for(let d=0;d<3;d++){
    const f=new Flight(ROUTES[0],d)
    f.p.hp=2
    assert.equal(f.burst(),false)
    f.charge=100
    assert.equal(f.burst(),false)
    f.spawn(5,120,160)
    f.line(42,33);f.orbs.push({})
    assert.equal(f.burst(),true)
    assert.ok(f.charge<100&&!f.lines.length&&!f.orbs.length)
    if(d===0)assert.equal(f.fire,3)
    if(d===1)assert.equal(f.ice,4)
    if(d===2)assert.ok(f.p.shield&&f.p.hp===4)
    assert.equal(f.burst(),false)
  }
})
test('未击破首领时没有星标。重复相同输入的分数、受击和结局一致',()=>{
  function run(){
    const f=new Flight(ROUTES.at(-1),0)
    while(f.won===null)f.step()
    return [f.won,f.score,f.hits,f.time]
  }
  const a=run()
  assert.equal(a[0],false)
  assert.deepEqual(a,run())
})
