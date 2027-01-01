import test from 'node:test'
import assert from 'node:assert/strict'
import * as W from '../src/world.js'
import {TROOPS} from '../src/content.js'
import {Battle} from '../src/battle.js'
import {advanceEvent} from '../src/ops.js'
import {decodeSave} from '../src/save.js'
import {ORDERS,orderFor,preferredOrder,sandbox,quoteOrder,applyOrder} from '../src/muster/model.js'
import {army,handleMuster} from '../src/muster/panel.js'

const fresh=()=>W.createWorld(1_800_000_000_000)
test('军令按王城上限、兵种开放关卡分配名额，预览不改存档',()=>{
  for(const stage of [0,2,3,4,6,7,13,14,23,24,25,100])for(const keep of [1,2,5,8,13,14,35]){
    const s=fresh()
    Object.assign(s,{stage,keep})
    const initial=JSON.stringify(s)
    assert.ok(ORDERS[preferredOrder(s)])
    for(let i=0;i<ORDERS.length;i++){
      const draft=orderFor(s,i),q=quoteOrder(s,draft)
      assert.ok(q)
      assert.equal(W.sum(draft.army),W.teamCap(s))
      for(const t of TROOPS)if(t.gate>stage)assert.equal(draft.army[t.id],0)
      assert.equal(draft.formation,ORDERS[i].formation)
      assert.equal(q.trained-q.retired,W.teamCap(s)-W.troopCount(s))
    }
    assert.equal(JSON.stringify(s),initial)
  }
})
test('重编找补与逐个遣返再训练相同，仅新入伍士兵推进任务和活动',()=>{
  const s=fresh()
  s.stage=29;s.keep=18;s.army.fill(6)
  W.award(s,{food:3000,coin:3000,wood:3000})
  const team=[...s.team],dragon=s.dragon
  for(let i=0;i<ORDERS.length;i++){
    const draft=orderFor(s,i),q=quoteOrder(s,draft),expected=structuredClone(s)
    assert.ok(q.trained>0&&q.retired>0)
    for(const [j,n] of q.diff.entries())if(n<0)assert.ok(W.train(expected,j,n))
    for(const [j,n] of q.diff.entries())if(n>0){
      assert.ok(W.train(expected,j,n))
      advanceEvent(expected,'trained',n)
    }
    expected.formation=draft.formation
    assert.ok(applyOrder(s,draft))
    assert.deepEqual(s,expected)
    assert.deepEqual(s.team,team)
    assert.equal(s.dragon,dragon)
    const snapshot=JSON.stringify(s)
    assert.equal(applyOrder(s,draft),false)
    assert.equal(JSON.stringify(s),snapshot)
    assert.deepEqual(decodeSave(snapshot,s.clock).army,draft.army)
    draft.army[0]=999
    assert.ok(s.army[0]<=36)
  }
})
test('只验净消耗，缺一份木材或拟用未开放兵种时整笔操作无副作用',()=>{
  const s=fresh(),draft={army:[2,3,0,0,0,0],formation:1}
  Object.assign(s.bag,{wood:19,food:6,coin:0})
  const initial=JSON.stringify(s),q=quoteOrder(s,draft)
  assert.equal(q.affordable,false)
  assert.deepEqual(q.refund,{coin:15})
  assert.deepEqual(q.cost,{wood:20,food:6})
  for(const bad of [null,draft,{...draft,formation:9},{...draft,formation:'1'},
      ...[[1,1],[0,0,1,0,0,0],[11,0,0,0,0,0],[0,-1,0,0,0,0],[0.1,0,0,0,0,0],Array(6)].map(army=>({...draft,army}))]){
    assert.equal(applyOrder(s,bad),false)
    assert.equal(JSON.stringify(s),initial)
  }
  s.bag.wood++
  assert.ok(applyOrder(s,draft))
  assert.equal(s.bag.coin,15)
  assert.equal(s.bag.wood+s.bag.food,0)
  assert.equal(s.today.trained,1)
})
test('沙盘保留公会加成、前后排、英雄与巨龙，预览战力等于换阵后实战',()=>{
  const s=fresh()
  s.keep=20;s.stage=25;s.heroes.fill(20);s.team=[0,1,2];s.trained.fill(4);s.army.fill(6)
  Object.defineProperty(s,'guildBonus',{get:()=>.13})
  for(let formation=0;formation<3;formation++){
    const preview=sandbox(s,{formation})
    s.formation=formation
    const actual=new Battle({player:W.lineup(s),n:s.stage+1})
    assert.equal(preview.power,W.force(s))
    assert.deepEqual(preview.units,actual.fronts[0])
    assert.equal(preview.front+preview.back,40)
    assert.equal(preview.weather,actual.weather)
  }
})
test('沿用现阵后可手动改编，预览和缺料提醒不扣材料，三份预设可独立恢复',()=>{
  const s=fresh(),p={key:'army',tab:3}
  let changed=0,gap
  const api={refresh(){},toast(){},lacking(cost){gap=cost},changeStat(fn){changed++;fn()}}
  const run=(k,d)=>handleMuster(s,p,k,d,api)
  s.bag.wood=1
  W.savePreset(s,0)
  const initial=structuredClone(s)
  run('current')
  run('sub',0)
  run('add',1)
  run('add',2)
  run('deploy')
  assert.equal(changed,0)
  assert.deepEqual(gap,{food:6,wood:20})
  assert.deepEqual(s,initial)
  s.bag.wood=1000
  run('deploy')
  assert.equal(changed,1)
  W.savePreset(s,1)
  assert.deepEqual(s.army,[2,3,0,0,0,0])
  run('order',2)
  run('deploy')
  W.savePreset(s,2)
  assert.equal(changed,2)
  for(let i=0;i<3;i++){
    assert.ok(W.swapPreset(s,i))
    assert.deepEqual(s.army,s.presets[i].army)
    assert.equal(s.formation,s.presets[i].formation)
    assert.match(army(s,{tab:2,book:i}).html,new RegExp('preset:load:'+i))
  }
})
