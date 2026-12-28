import assert from 'node:assert/strict'
import {phones,mobile,read,tap,control} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import {DRAGONS} from '../src/content.js'

await mobile('dragons',async({open,shot})=>{
  for(const size of phones){
    const s=createWorld()
    s.stage=41;s.keep=19;s.bag.coin=60000;s.bag.scale=300
    s.heroes[0]=58;s.trained.fill(30);s.gear.fill(40)
    s.settings.autoSkill=false
    const p=await open(size,s,{file:size[0]===430})
    await tap(p,'open:heroes','open:dragon')
    await shot(p,'fire')
    const i=size[0]===390?2:1
    await tap(p,'tab:'+i,'drakeArt:'+i)
    await shot(p,'art')
    await tap(p,'dismiss','up:dragons:'+i)
    assert.equal(await p.locator('.received').getAttribute('data-fx'),'companion')
    await shot(p,'awakening',860)
    await tap(p,'response:1')
    assert.ok(await control(p,'activeDragon:'+i).isDisabled())
    assert.equal((await read(p)).dragon,i)
    assert.equal((await read(p)).bag.scale,260)
    await shot(p,'deployed')
    await p.reload()
    await p.locator('.forge-btn').waitFor()
    await tap(p,'fight:story')
    const card=p.locator('.bv-d.is-ready')
    await card.waitFor({timeout:11000})
    assert.match(await card.innerText(),new RegExp(DRAGONS[i].skill))
    await card.tap()
    await p.locator('.bv-cutin .battle-splash').waitFor({state:'attached'})
    assert.match(await p.locator('.bv-cutin').innerText(),new RegExp(DRAGONS[i].skill))
    await shot(p,'cutin',208)
    await p.locator('[data-battle="auto"]').tap()
    for(let n=0;n<2;n++)await p.locator('[data-battle="speed"]').tap()
    const next=p.locator('[data-battle="next"]')
    await next.waitFor({timeout:25000})
    assert.equal((await read(p)).stage,42)
    await shot(p,'victory',490)
    const rect=await next.boundingBox()
    assert.ok(rect.y>=0&&rect.y+rect.height<=size[1])
    await next.tap()
    await p.locator('.bv-title').waitFor()
    await p.close()
  }
})
