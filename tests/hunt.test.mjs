import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld} from '../src/world.js'
import {decodeSave} from '../src/save.js'
import {PLOTS,canHunt,totalStars,stylesAllowed} from '../src/hunt/book.js'
import {project,summit,badges,reenter,intent,range,price} from '../src/hunt/duel.js'
import {enterHunt,huntTurn,blankHunt} from '../src/hunt/progress.js'

// 起始英雄与焰翼，无等级、无星标战法。每条指令是列号 × 4 加招式号。
const paths=[
  [8,4,0,3],[8,0,0,7,0],[1,8,7,4,8,8,3],
  [5,10,8,8,4,0,3,0],[8,8,5,0,7,4,5,8,7],[5,0,4,8,4,7,0,4,0,3],
  [5,8,6,4,3,1,4,4,3],[0,6,5,8,7,5,8,9,4,3],[0,1,4,6,0,3,4,0,4,4,11],
  [4,8,5,3,5,0,4,11,5,0,3],[5,0,1,7,5,8,8,7,0,1,4,7,8,8],[8,5,11,5,1,4,0,7,5,5,0,3,5,0,7]
]
const restore=s=>decodeSave(JSON.stringify(s))
const step=(s,t,code)=>huntTurn(s,t,code>>2,code%4)
test('12 场首领战可用初始英雄和龙拿到 36 星，战中断点重演，重复通关不重复领取',()=>{
  let s=createWorld()
  for(const p of PLOTS){
    const id=p.id
    s.stage=p.gate
    assert.ok(canHunt(s,id))
    let original
    for(let pass=0;pass<2;pass++){
      const log=paths[id],turn=enterHunt(s,id,0,0,0)
      assert.equal(turn.rank,0)
      assert.equal(enterHunt(s,id,0,0,0),undefined)
      let result
      for(const [t,code] of log.entries()){
        s=restore(s)
        const expected=reenter(s.hunt.active)
        assert.equal(expected.turn,t)
        const preview=project(expected,code>>2,code%4)
        const outcome=step(s,t,code)
        assert.deepEqual(outcome.outcome,preview)
        assert.equal(step(s,t,code),undefined)
        result=outcome.result
      }
      assert.equal(result.marks,7)
      assert.equal(result.newMarks,pass?0:7)
      assert.equal(result.record,!pass)
      assert.equal(s.hunt.active,null)
      if(!pass)original=structuredClone(s.bag)
      else assert.deepEqual(s.bag,original)
      assert.deepEqual(restore(s).hunt,s.hunt)
      assert.equal(badges(reenter(s.hunt.bests[id])),7)
    }
  }
  assert.equal(totalStars(s.hunt),36)
  assert.equal(stylesAllowed(s.hunt),5)
  assert.equal(s.hunt.clears,24)
})
test('旧存档、门槛、未拥有搭档、未解锁战法、无效回合与替换指令',()=>{
  const s=createWorld()
  delete s.hunt
  s.hunt=restore(s).hunt
  assert.deepEqual(s.hunt,blankHunt())
  assert.equal(enterHunt(s,0,0,0,0),undefined)
  s.stage=240
  for(const args of [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1],[-1,0,0,0]])assert.equal(enterHunt(s,...args),undefined)
  enterHunt(s,0,0,0,0)
  const a=structuredClone(s)
  for(const v of [[0,0,3],[0,5,0],[1,1,0],[0,0,-1]])assert.equal(huntTurn(s,...v),undefined)
  assert.deepEqual(a,s)
  for(const op of [h=>h.active.orders=[3],h=>h.active.rank=99,h=>h.active.orders=paths[0],h=>h.medals[0]=7,h=>h.lead=1,h=>h.style=4,h=>h.active.id=1]){
    const bad=structuredClone(s)
    op(bad.hunt)
    assert.throws(()=>restore(bad))
  }
})
test('全程不走位也不防御只能过第一座石门，失败或超时无奖励',()=>{
  for(const p of PLOTS){
    let b=summit(p.id,0,0,0,0)
    while(!b.finished)b=project(b,[1,0,2].find(x=>range(b,x)),0).after
    assert.equal(b.won,p.id===0)
  }
  const s=createWorld();s.stage=5
  const bag={...s.bag}
  enterHunt(s,0,0,0,0)
  let result
  for(let t=0;s.hunt.active;t++)result=huntTurn(s,t,1,1).result
  assert.equal(result.marks,0)
  assert.deepEqual(s.bag,bag)
  assert.equal(s.hunt.clears,0)
})
test('破韧打断、追击、龙技、结冰封路、熔痕与星蚀均参与实际计算',()=>{
  const b={...summit(0,0,0,0,0),energy:6,guard:2,turn:3}
  const smash=project(b,0,2)
  assert.ok(smash.shattered&&smash.after.broken)
  assert.equal(smash.harm,0)
  const next=project(smash.after,0,0)
  assert.ok(next.damage>project({...smash.after,broken:false},0,0).damage)
  assert.equal(project({...b,dragon:1,guard:6},0,3).harm,0)
  assert.ok(project({...b,dragon:2,hp:8},1,3).heal>0)
  const frozen=project(summit(3,0,0,0,0),1,0).after
  assert.equal(range(frozen,frozen.ice),false)
  const fire=project(summit(6,0,0,0,0),1,0).after
  assert.equal(fire.burn,1)
  assert.equal(intent(fire).harm[1],intent(fire).area[1]+9)
  const drain={...summit(9,1,0,0,0),energy:4}
  assert.ok(project(drain,1,0).delta<1)
  assert.equal(price({...b,hero:7},3),4)
})
