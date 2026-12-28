import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,lineup} from '../src/world.js'
import {decodeSave} from '../src/save.js'
import {beginBattle,competitive,practice} from '../src/modes.js'
import {activeSeal,equipSeal,newSeal,pulseSeal,WAR_ART,sealReport} from '../src/war-art.js'
import {Battle} from '../src/battle.js'

function veteran(){
  const s=createWorld()
  s.stage=150
  s.chronicle.armor.fill(156)
  s.heroes[0]=15
  s.settings.autoSkill=false
  return s
}
function stage(q,mode='story'){
  const s=veteran()
  assert.ok(equipSeal(s.chronicle,q))
  const b=beginBattle(s,mode,{seed:578})
  b.nextWave()
  for(const u of b.fronts[1])u.hp=u.max=999999
  b.frame=b.seal.ready
  return b
}
test('军印跟随、固定与旧档补齐，只可选完整六件套',()=>{
  const s=veteran(),c=s.chronicle
  c.armor[2]=9
  assert.equal(activeSeal(c),1)
  assert.equal(equipSeal(c,2),false)
  assert.equal(equipSeal(c,1),true)
  c.armor[2]=156
  assert.equal(activeSeal(c),1)
  assert.equal(decodeSave(JSON.stringify(s)).chronicle.seal,1)
  for(const rank of [7,-1,1.5,NaN,'6']){
    assert.equal(equipSeal(c,rank),false)
    assert.equal(newSeal(rank),null)
  }
  c.seal=6;c.armor[0]=155
  assert.throws(()=>decodeSave(JSON.stringify(s)))
  delete c.seal
  assert.equal(activeSeal(decodeSave(JSON.stringify(s)).chronicle),5)
})
test('军印自动出手按逻辑帧计时，暂停和空场不消耗，后续攻击不跨波',()=>{
  const b=stage(5)
  b.choices=[2,3,5];pulseSeal(b);assert.equal(b.seal.casts,0)
  b.choices=[]
  b.frame--;pulseSeal(b);assert.equal(b.seal.casts,0)
  b.frame++;pulseSeal(b);assert.equal(b.seal.casts,1)
  const dmg=b.damage
  b.frame+=6;b.wave++;pulseSeal(b)
  assert.equal(b.damage,dmg)
  assert.equal(b.seal.repeat,null)
  b.frame=b.seal.ready
  const enemies=b.fronts[1];b.fronts[1]=[]
  pulseSeal(b);assert.equal(b.seal.casts,1)
  b.fronts[1]=enemies;pulseSeal(b);assert.equal(b.seal.casts,2)
})
test('青林回春保护矿车，星门禁疗对军印生效，护盾封顶计入实际值',()=>{
  const b=stage(1,'rush')
  const u=b.cart
  u.hp=10;u.barrier=u.max*.65
  b.portal={mask:4}
  pulseSeal(b)
  assert.equal(u.hp,10+Math.ceil(u.max*.015))
  assert.equal(b.seal.heals,b.healed)
  assert.ok(b.seal.shields>0)
  assert.equal(b.seal.shields,b.fronts[0].filter(x=>x!==u).reduce((a,x)=>a+x.barrier,0))
  assert.match(sealReport(b.seal),/治疗.*护盾/)
})
test('双燕第二刃、双月控制减免、光枪减冷却与七星七目标',()=>{
  for(const q of [2,3,4,6]){
    const b=stage(q)
    const target=b.fronts[1][0]
    b.focus=target.uid;b.focusEnd=3.5
    target.boss=true
    const hero=b.fronts[0].find(u=>u.type==='h')
    hero.skillCD=4
    pulseSeal(b)
    const before=b.damage
    if(q===2){
      b.frame+=6;pulseSeal(b);assert.equal(b.damage,before)
      b.frame++;pulseSeal(b);assert.ok(b.damage>before)
    }
    if(q===3){assert.equal(target.frozen,1.6*.24);assert.ok(b.seal.frozen>=1)}
    if(q===4){assert.equal(hero.skillCD,3);assert.ok(b.seal.haste>=1)}
    if(q===6){assert.equal(b.fronts[1].filter(u=>u.hp<u.max).length,7);assert.ok(b.seal.shields>0)}
    assert.equal(b.counter[b.seal.pic],b.damage)
    assert.equal(b.seal.damage,b.damage)
    assert.equal(b.seal.casts,1)
    assert.match(sealReport(b.seal),new RegExp(WAR_ART[q].name))
  }
})
test('三裂响应手动集火，首个目标倒下后转为追击首领',()=>{
  const b=stage(5),[m,boss]=b.fronts[1]
  m.hp=1;boss.boss=true
  b.focus=m.uid;b.focusEnd=3
  pulseSeal(b)
  assert.equal(m.hp,0)
  assert.equal(boss.hp,boss.max)
  b.frame+=6;pulseSeal(b)
  const v=boss.hp
  assert.ok(v<boss.max)
  b.frame+=6;pulseSeal(b)
  assert.ok(boss.hp<v)
  assert.equal(b.seal.repeat,null)
  assert.equal(b.seal.casts,1)
})
test('个人战役能触发，竞技、同服快照、回放均不带入军印',()=>{
  const s=veteran()
  const player=competitive(lineup(s)),opponent=competitive(practice(s,1))
  const b=beginBattle(s,'story')
  for(let i=0;i<45;i++)b.step()
  assert.equal(b.seal.casts,1)
  assert.ok(b.seal.damage>0)
  assert.equal(beginBattle(s,'story',{replayOnly:true}).seal,null)
  assert.equal(beginBattle(s,'raid',{player}).seal,null)
  assert.equal(beginBattle(s,'arena',{opponent}).seal,null)
  assert.equal(new Battle({player,opponent,seal:6}).seal,null)
  assert.equal(new Battle({player,mode:'arena',seal:6}).seal,null)
})
