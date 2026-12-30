import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,force,lineup,fighterStats} from '../src/world.js'
import {SIGILS,STAR_SIGNS,crestSlots,socketCount,crestBonus,exhibitBonus,museumBonuses,signState} from '../src/chronicle.js'
import {decodeSave} from '../src/save.js'
import {strategies,validOutfit,sameOutfit,forSign,tryOutfit,suggest} from '../src/museum/model.js'
import {drawings} from '../src/museum/chart.js'

const empty={攻击:0,生命:0,技能:0,暴击:0,攻速:0}
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' 与 '+b+' 不一致')
function world(stage=40){
  const s=createWorld()
  s.stage=stage
  return s
}
function gallery(stage=40){
  const s=world(stage)
  s.chronicle.sigils=SIGILS.map((_,i)=>1+i%5)
  s.chronicle.seen=SIGILS.map((_,i)=>i)
  return s
}
const reload=s=>decodeSave(JSON.stringify(s),s.clock)

test('收藏馆 · 星座每个主星都有对应藏品，所有藏品均有联系',()=>{
  assert.equal(drawings.length,STAR_SIGNS.length)
  const all=new Set()
  STAR_SIGNS.forEach(([,members,always,together],i)=>{
    const scene=drawings[i]
    assert.equal(members.length,scene.pins.length)
    assert.equal(members.length,new Set(members).size)
    assert.ok(scene.path&&scene.verse)
    for(const [x,y] of scene.pins)assert.ok(x>25&&x<275&&y>24&&y<234)
    for(const j of members){assert.ok(SIGILS[j]);all.add(j)}
    for(const [key,n] of [always,together])assert.ok(Object.hasOwn(empty,key)&&n>0&&n<1)
  })
  assert.equal(all.size,SIGILS.length)
})
test('收藏馆 · 陈列、升阶和满阶的佩戴数值逐项进入上阵阵容',()=>{
  const s=world(0),c=s.chronicle
  assert.deepEqual(museumBonuses(c).total,empty)
  assert.deepEqual(crestSlots(s),empty)
  c.sigils[12]=1
  eq(crestSlots(s).攻击,.03)
  const first=force(s)
  c.worn=[12]
  eq(crestBonus(c,12),.18)
  eq(lineup(s).crest.攻击,.21)
  assert.ok(force(s)>first)
  c.sigils[12]=2
  eq(crestBonus(c,12),.189)
  c.sigils[12]=21
  eq(crestBonus(c,12),.36)
  c.sigils[12]=500
  eq(crestBonus(c,12),.36)
  c.worn=[]
  eq(crestSlots(s).攻击,exhibitBonus(12))
  assert.equal(force(s),first)
  assert.deepEqual(reload(s).chronicle,c)
})
test('收藏馆 · 集齐、同戴、两册常驻互相独立，解除佩戴会精确撤销联动',()=>{
  for(const [k,[,ids,[attr,base],[pair,bonus]]] of STAR_SIGNS.entries()){
    const s=world(),c=s.chronicle
    for(const id of ids.slice(1))c.sigils[id]=1
    assert.deepEqual(signState(c,k),{missing:[ids[0]],lit:false,linked:false})
    assert.equal(forSign(s,k),undefined)
    c.sigils[ids[0]]=1
    const set=museumBonuses(c)
    eq(set.collection[attr],base)
    assert.deepEqual(set.active,empty)
    c.worn=forSign(s,k)
    assert.ok(signState(c,k).linked)
    const linked=museumBonuses(c)
    eq(linked.active[pair],bonus)
    for(const stat of Object.keys(empty))eq(linked.total[stat],set.total[stat]+linked.wear[stat]+linked.active[stat])
    c.worn.pop()
    assert.deepEqual(museumBonuses(c).active,empty)
  }
  const s=gallery(),c=s.chronicle
  eq(museumBonuses(c).full.攻击,.07)
  eq(museumBonuses(c).full.生命,.07)
  c.sigils[0]=0
  eq(museumBonuses(c).full.攻击,.05)
  c.sigils[13]=0
  eq(museumBonuses(c).full.攻击,0)
  c.sigils[0]=1
  eq(museumBonuses(c).full.攻击,.02)
})
test('收藏馆 · 槽位跟随主线解锁，旧档超编只卸下，不删除藏品',()=>{
  for(const [stage,n] of [[0,1],[11,1],[12,2],[39,2],[40,3],[240,3]]){
    const s=gallery(stage),c=s.chronicle
    c.worn=[7,6,13]
    const restored=reload(s)
    assert.equal(socketCount(s),n)
    assert.deepEqual(restored.chronicle.worn,c.worn.slice(0,n))
    assert.deepEqual(restored.chronicle.sigils,c.sigils)
    assert.equal(validOutfit(s,[7,6,13]),n===3)
    assert.deepEqual(forSign(restored,2),n===1?undefined:[6,7,13].slice(0,n))
    assert.deepEqual(forSign(restored,4),n===3?[11,12,13]:undefined)
  }
  const s=gallery()
  s.chronicle.sigils[6]=0
  for(const ids of [false,null,[],[6],[0,1,2,3],[1,1],[14],[-1],['1'],[.4],[NaN],Array(1)]){
    const dropAll=Array.isArray(ids)&&ids.length===0
    assert.equal(validOutfit(s,ids),dropAll)
    if(!dropAll)assert.equal(tryOutfit(s,ids),undefined)
  }
  s.chronicle.worn=[6]
  assert.throws(()=>reload(s))
  assert.equal(forSign(s,'toString'),undefined)
  assert.equal(suggest(s,-1),undefined)
  assert.equal(suggest(world(),0),undefined)
})
test('收藏馆 · 逐一核对 364 套穿搭的真实战力差和六类推荐，不改动原存档',()=>{
  const s=gallery(),c=s.chronicle
  s.keep=19;s.team=[0,3,8];s.heroes=s.heroes.map((_,i)=>i+8)
  s.army=[6,5,5,5,3,3];s.dragons=[15,12,6];s.gear=[13,2,7,25]
  s.formation=2
  Object.defineProperty(s,'guildBonus',{get:()=>.12})
  c.worn=[3,4,5];c.armor=[55,39,44,17,101,27]
  const snapshot=JSON.stringify(s),base=force(s),all=[]
  for(let i=0;i<12;i++)for(let j=i+1;j<13;j++)for(let k=j+1;k<14;k++){
    const ids=[i,j,k],plan=tryOutfit(s,ids),before=c.worn
    assert.equal(JSON.stringify(s),snapshot)
    c.worn=ids
    const delta=force(s)-base,total=museumBonuses(c).total
    assert.equal(plan.delta,delta)
    assert.deepEqual(plan.after,total)
    all.push({ids,delta,total})
    c.worn=before
  }
  assert.equal(all.length,364)
  for(const [key,stat] of strategies.entries()){
    const best=suggest(s,key)
    assert.ok(validOutfit(s,best.ids))
    const top=Math.max(...all.map(v=>v.total[stat]||0))
    const eligible=all.filter(v=>Math.abs((v.total[stat]||0)-top)<1e-8)
    const power=Math.max(...eligible.map(v=>v.delta))
    assert.ok(eligible.some(v=>v.delta===power&&sameOutfit(v.ids,best.ids)),stat)
    assert.equal(best.delta,power)
  }
  assert.equal(JSON.stringify(s),snapshot)
})
test('收藏馆 · 高阶暴击和攻速组合不会令常规上阵必定暴击或零间隔',()=>{
  const s=gallery(240),c=s.chronicle
  c.sigils.fill(99);c.armor.fill(600);c.links=[0,1,2,3,4,5,6,7]
  s.heroes.fill(999);s.gear.fill(300);s.formation=2
  for(const id of [3,5]){
    c.worn=suggest(s,id).ids
    const p=lineup(s)
    for(const role of ['h','u','d']){
      const u=fighterStats(p,role,0)
      assert.ok(u.crit>0&&u.crit<1)
      assert.ok(u.rate>0&&Number.isFinite(u.rate))
    }
  }
})
