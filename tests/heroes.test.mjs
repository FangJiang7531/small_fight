import test from 'node:test'
import assert from 'node:assert/strict'
import {heroes,hero} from '../src/heroes/panel.js'
import {createWorld,lineup,fighterStats,upgrade,hire,heroCap} from '../src/world.js'
import {HEROES} from '../src/content.js'
import {fmt} from '../src/ui.js'

test('英雄名册只展示一个同名画卷入口，进度和招募状态随存档变化',()=>{
  const s=createWorld()
  const page=i=>hero(s,{i,tab:0}).html
  const roster=heroes(s).html
  for(const h of HEROES){
    assert.equal(roster.split('data-a="hero:'+h.id+'"').length,2)
    assert.ok(page(h.id).includes('data-hs-cast="'+h.id+'"'))
  }
  const locked=HEROES.find(h=>h.gate>s.stage)
  assert.match(page(locked.id),/data-a="open:story"/)
  assert.doesNotMatch(page(locked.id),/data-a="hire:/)
  s.stage=locked.gate
  s.bag.ticket=locked.cost
  assert.ok(page(locked.id).includes('data-a="hire:'+locked.id+'"'))
  assert.ok(hire(s,locked.id))
  assert.doesNotMatch(page(locked.id),/data-a="hire:/)
  assert.ok(page(locked.id).includes('data-a="line:'+locked.id+'"'))
  s.heroes[locked.id]=heroCap(s)
  s.stars[locked.id]=10
  assert.match(page(locked.id),/data-a="up:heroes:\d+" disabled/)
  assert.match(hero(s,{i:locked.id,tab:1}).html,/data-a="up:stars:\d+" disabled/)
})

test('等级和星阶增幅与实战公式一致，预览不修改英雄、队伍或材料',()=>{
  const s=createWorld()
  s.keep=20
  s.stage=42
  s.heroes.fill(100)
  s.stars.fill(3)
  s.bag.star=10000
  s.bag.ticket=200
  s.bag.coin=s.bag.food=1000000
  for(const h of HEROES)for(const [tab,kind] of ['heroes','stars'].entries()){
    const i=h.id,snapshot=structuredClone(s),before=fighterStats(lineup(s),'h',i)
    const {html}=hero(s,{i,tab})
    assert.deepEqual(s,snapshot)
    assert.equal(upgrade(snapshot,kind,i),1)
    const after=fighterStats(lineup(snapshot),'h',i)
    for(const [key,label] of [['hp','生命'],['atk','攻击']]){
      const snippet=label+'<em>+'+fmt(after[key]-before[key])+'</em></small><b>'+fmt(before[key])+'</b>'
      assert.ok(html.includes(snippet),h.name+' '+kind+' '+label)
    }
  }
})
