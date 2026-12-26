import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as W from '../src/world.js'
import * as M from '../src/modes.js'
import {Battle,resolveBattle} from '../src/battle.js'
import {decodeSave} from '../src/save.js'
const fresh=()=>W.createWorld()
function run(b){
  assert.ok(b)
  while(b.won===null){
    if(b.choices.length)b.choose(b.choices[0])
    b.step()
    assert.ok(b.frame<4000)
  }
  return b
}
test('初期三波对抗、真实动作和幂等结算',()=>{
  const s=fresh(),events=new Set()
  const b=run(M.beginBattle(s,'story',{view:(kind)=>events.add(kind)}))
  assert.ok(b.kills>=30&&b.won&&b.wave===3)
  for(const k of ['wave','hit','shot','death','cast'])assert.ok(events.has(k))
  const r=M.settle(s,b)
  assert.ok(r.first&&r.items.coin>0&&s.stage===1)
  const copy=JSON.stringify(s)
  assert.ok(!M.settle(s,b))
  assert.equal(JSON.stringify(s),copy)
  assert.equal(decodeSave(copy).records.length,1)
})
test('锁定、手动技能和冷却',()=>{
  const s=fresh()
  W.hire(s,1);s.settings.autoSkill=false
  const b=M.beginBattle(s)
  for(let i=0;i<80;i++)b.step()
  const t=b.fronts[1][0]
  assert.ok(t&&b.tap(t.x,t.y-18))
  assert.equal(b.focus,t.uid)
  const a=b.fronts[0].find(x=>x.type==='h'&&x.id===1)
  assert.ok(b.request(a.uid))
  assert.equal(b.request(a.uid),false)
  assert.equal(M.settle(s,b),undefined)
})
test('同一阵容和种子在有无画面时计算完全一致，竞技强制自动施放',()=>{
  const s=fresh()
  s.stage=12;W.hire(s,1)
  const player=M.competitive(W.lineup(s)),opponent=M.competitive(M.practice(s,2))
  const options={mode:'arena',opponent,player,n:1,seed:5544}
  const a=resolveBattle(options),b=resolveBattle({...options,auto:false,view:()=>{}})
  assert.deepEqual(a.report(),b.report())
  assert.ok(a.auto)
  assert.equal(a.tap(5,5),false)
})
test('练习阵容、分享码和对战校验',()=>{
  const s=fresh()
  s.stage=7;s.name='龙之队'
  assert.equal(M.beginBattle(s,'travel'),undefined)
  const squad=M.readCode(M.shareCode(s))
  assert.deepEqual(squad,M.validateSquad(W.lineup(s)))
  assert.equal(M.readCode('bad'),null)
  assert.equal(M.validateSquad({...squad,team:[0,0]}),null)
  assert.equal(M.validateSquad({...squad,army:[999,0,0,0,0,0]}),null)
  assert.equal(M.competitive({...squad,bonus:1e10}).bonus,1)
  for(let i=0;i<6;i++){
    const b=run(M.beginBattle(s,'arena',{opponent:M.practice(s,i%3)}))
    assert.equal(M.settle(s,b).paid,i<5)
  }
  assert.equal(decodeSave(JSON.stringify(s)).arena.history.length,6)
})
test('高塔祝福暂停并恢复、首领伤害、护送目标和远航状态',()=>{
  const s=fresh()
  s.stage=15
  W.purchase(s,'first')
  W.hire(s,1);s.keep=8;s.heroes=[27,27,27,0,0,0,0,0,0]
  s.gear=[6,4,2,4];s.army=[6,5,5,3,3,0]
  const tower=M.beginBattle(s,'tower')
  while(!tower.choices.length&&tower.won===null)tower.step()
  const f=tower.frame;tower.step();assert.equal(f,tower.frame)
  assert.equal(tower.choices.length,3)
  assert.equal(M.settle(s,run(tower)).win,true)
  for(let i=0;i<4;i++){
    const b=run(M.beginBattle(s,'raid'))
    assert.equal(M.settle(s,b).paid,i<3)
    assert.ok(s.bestBoss>0)
  }
  const r=run(M.beginBattle(s,'rush'))
  assert.ok(r.cart&&r.kills>0);M.settle(s,r)
  assert.ok(M.embark(s))
  for(let i=0;i<6;i++){
    const choice=M.steer(s,0)
    if(choice.battle)M.settle(s,run(M.beginBattle(s,'travel')))
    decodeSave(JSON.stringify(s))
  }
  assert.equal(s.travel,null);assert.equal(s.stats.trips,1)
})
test('每个英雄和巨龙都能触发独立技能，强敌能够击败未培养部队',()=>{
  const s=fresh()
  s.stage=50
  assert.equal(run(M.beginBattle(s)).won,false)
  s.keep=16;s.heroes.fill(20);s.dragons.fill(6);s.trained.fill(8)
  s.army=[5,4,3,4,4,3]
  const casts=new Set()
  for(let i=0;i<9;i++){
    s.team=[i];s.dragon=i%3
    const b=M.beginBattle(s,'raid',{view:(k,e)=>{if(k==='cast')casts.add(e.id)}})
    run(b)
  }
  for(const id of [0,1,2,3,4,5,6,7,8,11,12,13])assert.ok(casts.has(id),'未施放 '+id)
})
