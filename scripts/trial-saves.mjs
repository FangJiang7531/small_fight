import {createWorld,harvest,award} from '../src/world.js'
import {beginBattle,settle} from '../src/modes.js'
import {decodeSave} from '../src/save.js'
import {grow} from './balance.mjs'
import assert from 'node:assert/strict'

function sample(stage,name,rank){
  const s=createWorld()
  for(let i=0;i<5;i++)harvest(s)
  while(s.stage<stage){
    grow(s)
    const b=beginBattle(s,'story',{seed:5+s.stage*7})
    while(b.won===null)b.step()
    assert.ok(b.won,'培养路线中断 '+s.stage)
    settle(s,b)
  }
  s.name=name
  s.dragon=stage===42?2:1
  s.dragons=s.dragons.map(l=>Math.max(l,stage===42?9:32))
  s.bond.xp.fill(stage===42?24:90)
  s.bond.path=[1,2,1]
  s.chronicle.armor.fill(rank)
  s.chronicle.anvil=stage===42?7:17
  s.chronicle.seal=0
  s.settings.speed=1
  s.settings.chain=false
  award(s,{coin:100000,scale:360,ore:850,book:100,food:25000,wood:25000})
  const parsed=decodeSave(JSON.stringify(s))
  assert.equal(parsed.stage,stage)
  assert.equal(parsed.purchased.length,0)
  assert.equal(parsed.receipts.length,0)
  return parsed
}
process.stdout.write(JSON.stringify({'042关-三龙出航':sample(42,'三龙出航',22),'180关-天穹军印':sample(180,'天穹军印',156)}))
