import test from 'node:test'
import assert from 'node:assert/strict'
import '../liveops.js'
import * as W from '../src/world.js'
import * as C from '../src/chronicle.js'
import {PACKS,EXCHANGE} from '../src/content.js'
import {beginBattle,settle} from '../src/modes.js'
import {decodeSave} from '../src/save.js'
import {acceptMail} from '../src/social/link.js'
import {calendar,loadSchedule,ensureEvent,advanceEvent,claimEvent,festivalPrize,activeEvent} from '../src/ops.js'

function pass(s,mode,options){
  const b=beginBattle(s,mode,options)
  while(b.won===null){
    if(b.choices.length)b.choose(b.choices[0])
    b.step()
    assert.ok(b.frame<5000)
  }
  assert.equal(b.won,true)
  const result=settle(s,b)
  assert.equal(settle(s,b),undefined)
  return result
}
test('纪念印只记入档案，直领礼包、兑换和扫荡不产生纪念印',()=>{
  const s=W.createWorld()
  for(const p of PACKS)W.purchase(s,p.id)
  for(const [i,[,k,,cur]] of EXCHANGE.entries()){
    assert.ok(!(cur in C.markNames)&&!(k in C.markNames))
    s.bag[cur]=50000
    assert.ok(W.exchange(s,i))
  }
  s.stage=20
  W.sweep(s,1)
  assert.equal(s.chronicle.marks+s.chronicle.edicts,0)
  assert.throws(()=>W.award(s,{windmark:1}))
  assert.throws(()=>W.award(s,{edict:1}))
  assert.equal(s.bag.edict,undefined)
  s.today.claims=[0,1,2,3]
  assert.equal(W.claim(s,'chest').windmark,2)
  assert.equal(W.claim(s,'chest'),undefined)
  assert.equal(s.chronicle.marks,2)
})
test('普通首通、每五关、大章节、塔层、重复过关与满级装备',()=>{
  const s=W.createWorld()
  s.heroes[0]=350
  assert.equal(pass(s,'story').items.windmark,1)
  s.stage=4
  assert.equal(pass(s,'story').items.windmark,3)
  s.stage=19
  assert.equal(pass(s,'story').items.edict,1)
  assert.equal(pass(s,'story',{replay:20}).items.windmark,undefined)
  assert.equal(s.chronicle.crafted,3)
  s.tower=29
  assert.equal(pass(s,'tower').items.edict,1)
  assert.equal(s.chronicle.marks,8)
  assert.equal(s.chronicle.edicts,2)
  s.chronicle.armor.fill(C.armorCap(s))
  const before=s.bag.ore
  assert.equal(C.progressForge(s,5),6)
  assert.equal(s.bag.ore,before+1)
})
test('两套藏品每册全收录，跨册开启和恢复存档保持一致',()=>{
  const s=W.createWorld(),c=s.chronicle
  c.edicts=12;c.marks=24;s.stage=40
  assert.deepEqual(C.reveal(s,1,5),[])
  assert.deepEqual(C.reveal(s,2),[])
  assert.deepEqual(C.reveal(s,1,-1),[])
  assert.equal(c.edicts,12)
  const all=[]
  for(let i=0;i<4;i++)all.push(...C.reveal(s,0,5))
  for(let i=0;i<4;i++)all.push(...C.reveal(s,0))
  assert.deepEqual(C.reveal(s,0),[])
  for(let i=0;i<3;i++)assert.equal(new Set(all.slice(8*i,8*i+8)).size,8)
  assert.deepEqual(c.sigils.slice(0,8),Array(8).fill(3))
  assert.equal(C.album(c,0).complete,3)
  assert.equal(C.album(c,0).held,0)
  assert.equal(C.album(c,1).complete,0)
  for(let i=0;i<12;i++)C.reveal(s,1)
  assert.equal(C.album(c,1).complete,2)
  assert.equal(c.worn.length,3)
  assert.equal(c.seen.length,14)
  assert.equal(c.reads.length,36)
  assert.deepEqual(decodeSave(JSON.stringify(s)).chronicle,c)
})
test('档案兼容旧存档，异常佩戴、资源和派遣被拒绝',()=>{
  const s=W.createWorld()
  delete s.chronicle;delete s.bag.elixir
  const fresh=decodeSave(JSON.stringify(s))
  assert.deepEqual(fresh.chronicle,C.createChronicle())
  for(const x of [{edicts:-2},{marks:.5},{armor:[]},{worn:[3]},{dispatch:{id:0,hero:150,at:0}}]){
    const bad={...fresh,chronicle:{...fresh.chronicle,...x}}
    assert.throws(()=>decodeSave(JSON.stringify(bad)))
  }
})
test('排位邮箱凭证与常规资源分账，重试不会重复到账',()=>{
  const s=W.createWorld()
  const ctx={state:()=>s,award:(title,items)=>W.award(s,items)}
  const result={ids:[1,2,3],items:{...C.rankedMarks(15),gem:300}}
  assert.ok(acceptMail(ctx,{id:8},result))
  assert.equal(acceptMail(ctx,{id:8},result),false)
  assert.equal(s.bag.gem,460)
  assert.equal(s.chronicle.edicts,1)
  assert.equal(s.chronicle.marks,2)
  assert.throws(()=>acceptMail(ctx,{id:8},{ids:[4],items:{edict:-1}}))
})
test('派遣按存档时钟到期，奖励与预览完全相同，只能收取一次',()=>{
  const s=W.createWorld()
  assert.equal(C.dispatch(s,0,0),false)
  s.stage=36
  for(let i=0;i<3;i++){
    assert.ok(C.dispatch(s,i,0))
    assert.equal(C.recall(s),undefined)
    assert.equal(C.dispatch(s,0,0),false)
    W.tick(s,s.chronicle.dispatch.at)
    assert.deepEqual(C.recall(s),C.dispatchYield(s,i))
    assert.equal(C.recall(s),undefined)
  }
})
test('全年日历逐档核对，指定庆典才授予天穹敕印，过期后自动进入周常',()=>{
  assert.equal(calendar.length,25)
  let edicts=0
  for(const e of calendar){
    const s=W.createWorld(e.start*W.DAY)
    assert.equal(ensureEvent(s).id,e.id)
    assert.equal(claimEvent(s,0),undefined)
    advanceEvent(s,e.key,3*e.goal)
    for(let i=0;i<3;i++){
      assert.deepEqual(claimEvent(s,i),festivalPrize(s,e,i))
      assert.equal(claimEvent(s,i),undefined)
    }
    edicts+=s.chronicle.edicts
    assert.equal(s.chronicle.marks,9+s.chronicle.edicts)
    assert.equal(s.badges.length,1)
    assert.equal(activeEvent(e.start-1).end,e.start===calendar[0].start?activeEvent(e.start-1).end:e.start)
  }
  assert.equal(edicts,7)
  const last=calendar.at(-1)
  assert.equal(activeEvent(last.start+17).name,'每周远征')
  const invalid=['2027-02-30','无效日期','gift','wins',1,'测试','测试']
  assert.deepEqual(loadSchedule({schema:1,calendar:[invalid]}),[])
})


test('六组武装按 2、4、6 件累加。升阶不撤销低阶，存档无需额外领取状态',()=>{
  const s=W.createWorld(),a=s.chronicle.armor
  const stats=()=>C.crestSlots(s)
  const eq=(v,w)=>assert.ok(Math.abs(v-w)<1e-9,v+' != '+w)
  const base=stats()
  a[3]=4
  eq(stats().攻击,base.攻击)
  a[4]=4
  eq(stats().攻击,base.攻击+.008)
  a[5]=4
  const health=stats().生命
  a[0]=4
  eq(stats().生命,health+.012)
  a[1]=4
  const skill=stats().技能
  a[2]=4
  eq(stats().技能,skill+.01)
  assert.deepEqual(C.armorGroups(s.chronicle).map(t=>t.count),[6,0,0,0,0,0])
  a[3]=156
  eq(stats().技能,skill+.01)
  a.fill(156)
  eq(stats().技能,.4*155/197+.06)
  assert.equal(C.armorGroups(C.restoreChronicle(s.chronicle)).filter(z=>z.count===6).length,6)
  assert.equal(W.lineup(s).crest.技能,stats().技能)
})
test('锻造预告与实际升阶吻合，满级回收，星铸台一次可跨多级',()=>{
  const s=W.createWorld()
  s.chronicle.armor[0]=3
  const plan=C.nextForge(s)
  assert.equal(plan.promote,true)
  assert.equal(plan.pic,'gear1_0')
  assert.equal(plan.title,'青岚长剑')
  assert.equal(C.progressForge(s,5),0)
  assert.equal(s.chronicle.armor[0],plan.target)
  s.chronicle.armor[1]=C.armorCap(s)
  assert.equal(C.nextForge(s).recycle,true)
  assert.equal(C.progressForge(s,5),6)
  s.stage=12;s.chronicle.anvil=6
  s.chronicle.armor[2]=8
  assert.equal(C.nextForge(s).pic,'gear2_2')
  C.progressForge(s,5)
  assert.equal(s.chronicle.armor[2],10)
})


test('旧档先补未收录页，跨册时按预告次序发放且余额不足不动存档',()=>{
  const s=W.createWorld(),c=s.chronicle
  c.marks=6;c.edicts=1
  c.sigils=[1,0,1,1,0,1,1,1,1,1,0,1,1,1]
  const before=structuredClone(c)
  assert.deepEqual(C.upcoming(c,0,5),[1,4,0,1,2])
  assert.deepEqual(C.upcoming(c,1),[10])
  assert.deepEqual(c,before)
  assert.deepEqual(C.reveal(s,0,5),[1,4,0,1,2])
  assert.deepEqual(C.reveal(s,1),[10])
  assert.deepEqual(C.upcoming(c,1),[8])
  const after=structuredClone(c)
  assert.deepEqual(C.reveal(s,0,5),[])
  assert.deepEqual(C.reveal(s,1),[])
  assert.deepEqual(c,after)
  assert.deepEqual(c.reads,[10,2,1,0,4,1])
  assert.equal(c.marks,1)
  assert.equal(c.edicts,0)
})
