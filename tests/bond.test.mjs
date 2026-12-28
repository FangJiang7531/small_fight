import test from 'node:test'
import assert from 'node:assert/strict'
import {beginBattle,settle,competitive,shareCode,readCode} from '../src/modes.js'
import {AFFINITY,learn,dragonBond,artOf,switchArt,finishBond} from '../src/dragon-bond.js'
import {lineup,createWorld} from '../src/world.js'
import {decodeSave} from '../src/save.js'
import {Battle} from '../src/battle.js'
const start=(id=0)=>{
  const s=createWorld()
  s.stage=36;s.dragon=id;s.dragons.fill(2);s.heroes[0]=41
  return s
}
const decode=s=>decodeSave(JSON.stringify(s))
test('龙语从旧版存档迁移，按门槛解锁，切换和累计进度不丢失',()=>{
  const s=start()
  delete s.bond
  const t=decode(s)
  assert.equal(dragonBond(t,2).rank,1)
  assert.equal(switchArt(t,1,1),false)
  const r=learn(t,1,15)
  assert.deepEqual(r.opened,['琉璃冰牢','裂晶霜刺'])
  assert.equal(switchArt(t,1,2),true)
  assert.deepEqual(decode(t).bond,t.bond)
  assert.equal(switchArt(t,1,0),true)
  assert.equal(learn(t,1,999).rank,12)
  assert.equal(learn(t,1,2),undefined)
  assert.equal(t.bond.xp[1],AFFINITY.at(-1))
  assert.equal(switchArt(t,1,5),false)
  assert.equal(switchArt(t,1,-1),false)
  assert.equal(switchArt(t,3,0),false)
  assert.equal(switchArt(t,1,1.5),false)
  for(const data of [null,{}, {path:[2,0,0],xp:[0,0,0]}, {path:[0,0,0],xp:[180,0,0]}]){
    s.bond=data
    assert.throws(()=>decode(s),/默契/)
  }
  t.dragons[1]=0
  assert.throws(()=>decode(t),/默契/)
})
test('默契按实际出战龙、首胜、奖励次数结算，回放和失败不加点',()=>{
  const s=start()
  const b=beginBattle(s)
  b.won=true
  s.dragon=1
  assert.equal(settle(s,b).bond.gain,3)
  assert.equal(settle(s,b),undefined)
  assert.deepEqual(s.bond.xp,[3,0,0])
  const again=beginBattle(s,'story',{replay:31})
  again.won=true
  assert.equal(settle(s,again).bond,undefined)
  const tower=beginBattle(s,'tower')
  tower.won=true
  assert.equal(settle(s,tower).bond.gain,2)
  const rush=beginBattle(s,'rush')
  rush.won=true
  s.today.rush=3
  assert.equal(settle(s,rush).bond,undefined)
  assert.equal(finishBond(s,{...rush,replayOnly:true},false,false,true),undefined)
  const lost=beginBattle(s)
  lost.won=false
  assert.equal(settle(s,lost).bond,undefined)
  const fresh=createWorld()
  fresh.stage=4
  const f=beginBattle(fresh)
  f.won=true
  assert.equal(settle(fresh,f).bond,undefined)
})
function setup(id,k){
  const s=start(id)
  learn(s,id,16);switchArt(s,id,k)
  const b=beginBattle(s,'story',{seed:77})
  const caster=b.fronts[0].find(u=>u.type==='d')
  const mobs=Array.from({length:5},(_,n)=>b.monster(n,50+n*52,268))
  for(const u of mobs){u.hp=u.max=10000+u.id*50;u.armor=0}
  caster.skillCD=0;caster.crit=0
  return {s,b,caster,mobs}
}
test('两种焰翼龙语分别奖励击杀或优先追加首领伤害',()=>{
  const {b,caster,mobs}=setup(0,1)
  const max=b.rage
  mobs[0].hp=10
  b.request(caster.uid)
  assert.equal(b.rage,max+5.1)
  assert.ok(mobs[2].burn>0)
  const f=setup(0,2)
  const boss=f.b.monster(15,210,282,true)
  boss.hp=boss.max=6000
  f.b.request(f.caster.uid)
  assert.ok(boss.max-boss.hp>2*(f.mobs[0].max-f.mobs[0].hp))
})
test('凛冬的冰牢给队伍护盾，霜刺锁定生命最高的三名',()=>{
  const {b,caster,mobs}=setup(1,1)
  b.request(caster.uid)
  assert.ok(b.fronts[0].every(v=>v.barrier>0))
  assert.equal(mobs[3].frozen,3.4)
  const f=setup(1,2)
  f.b.request(f.caster.uid)
  const dmg=f.mobs.map(u=>u.max-u.hp)
  assert.deepEqual(dmg.slice(0,2),[dmg[0],dmg[0]])
  assert.ok(dmg.slice(2).every(n=>n>dmg[0]))
})
test('青芽能净化控制或推进友军技能，使用中技能进入正确冷却',()=>{
  const {b,caster}=setup(2,1)
  const h=b.fronts[0].find(u=>u.type==='h')
  h.stun=h.burn=h.frozen=1;h.hp=120
  b.request(caster.uid)
  assert.equal(h.burn+h.frozen+h.stun,0)
  assert.ok(h.hp>120+h.max*.34)
  assert.equal(caster.skillCD,10.4)
  const f=setup(2,2)
  const hero=f.b.fronts[0].find(u=>u.type==='h')
  hero.skillCD=6
  f.b.request(f.caster.uid)
  assert.equal(hero.skillCD,4)
  assert.equal(f.b.banners[0],4)
  assert.equal(f.caster.bond.art.skill,artOf(2,2).skill)
})
test('竞技、回放和阵容码不携带任何龙语增益',()=>{
  const {s}=setup(2,2)
  const p=competitive(lineup(s))
  const code=readCode(shareCode(s))
  assert.ok(!('bond' in code))
  const b=new Battle({mode:'arena',opponent:p,player:p,bond:dragonBond(s,2)})
  for(const side of b.fronts){
    const u=side.find(v=>v.type==='d')
    assert.ok(!u.bond)
    assert.equal(u.skillMax,11)
  }
  assert.equal(beginBattle(s,'story',{replayOnly:true}).bond,null)
  assert.equal(beginBattle(s,'arena',{player:p,opponent:p}).bond,null)
})
