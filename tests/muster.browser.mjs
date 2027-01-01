import assert from 'node:assert/strict'
import {mobile,phones,tap,read,control} from './display-kit.mjs'
import * as W from '../src/world.js'
import * as M from '../src/muster/model.js'

async function swipe(p){
  const box=await p.locator('.mu-scene').boundingBox()
  await p.mouse.move(box.x+box.width*.8,box.y+box.height*.4)
  await p.mouse.down()
  await p.mouse.move(box.x+box.width*.32,box.y+box.height*.4,{steps:6})
  await p.mouse.up()
  await control(p,'train:1:1').waitFor()
}
await mobile('muster',async({open,shot})=>{
  for(const size of phones){
    const s=W.createWorld()
    if(size[0]>320){
      s.keep=14;s.stage=25;s.team=[0,1,2];s.heroes.fill(15);s.trained.fill(10)
      s.army=[6,6,6,6,6,3]
      W.award(s,{coin:300000,food:300000,wood:300000})
    }
    const p=await open(size,s,{file:size[0]===430})
    await tap(p,'open:army')
    await shot(p,'01-hall',430)
    await p.locator('.unit-pic').tap()
    await p.locator('#object-info:not([hidden])').getByText('王国盾卫',{exact:true}).first().waitFor()
    await p.keyboard.press('Escape')
    await tap(p,'coach:noted')
    await swipe(p)
    await tap(p,'train:1:1')
    assert.equal((await read(p)).army[1],s.army[1]+1)
    await tap(p,'train:1:-1')
    assert.equal((await read(p)).bag.wood,s.bag.wood)
    await tap(p,'fill','tab:1')
    assert.equal(W.troopCount(await read(p)),W.teamCap(s))
    await tap(p,'up:trained:1')
    assert.equal((await read(p)).trained[1],s.trained[1]+1)
    await shot(p,'02-training')
    if(!s.stage){
      await tap(p,'muster:pick:5')
      await control(p,'open:story').waitFor()
      await shot(p,'03-locked')
    }
    await tap(p,'tab:2','muster:tactic:1')
    await shot(p,'04-board',380)
    const army=await read(p)
    assert.equal(army.formation,0)
    assert.equal(await p.locator('.mu-man').count(),M.sandbox(army).units.length)
    await tap(p,'formation:1','muster:book:2','preset:save:2')
    const saved=await read(p)
    assert.equal(saved.formation,1)
    assert.deepEqual(saved.presets[2].army,saved.army)
    await tap(p,'tab:3','muster:current','muster:sub:0','muster:add:1')
    await shot(p,'05-order',380)
    const checkout=await p.locator('.mu-ledger').boundingBox()
    assert.ok(checkout.y+checkout.height<=size[1])
    assert.deepEqual((await read(p)).army,saved.army)
    await tap(p,'muster:deploy')
    const reordered=await read(p)
    assert.equal(reordered.army[0],saved.army[0]-1)
    assert.equal(reordered.army[1],saved.army[1]+1)
    assert.equal(reordered.bag.wood,saved.bag.wood-20)
    assert.equal(reordered.bag.coin,saved.bag.coin+15)
    assert.ok(await control(p,'muster:deploy').isDisabled())
    await tap(p,'muster:order:2','muster:deploy')
    assert.deepEqual((await read(p)).army,M.orderFor(saved,2).army)
    await tap(p,'tab:2','preset:load:2')
    const restored=await read(p)
    assert.deepEqual(restored.army,saved.army)
    assert.equal(restored.formation,saved.formation)
    assert.equal(restored.bag.wood,saved.bag.wood)
    assert.ok(restored.harbor.noted.includes('army'))
    await p.close()
  }
})
