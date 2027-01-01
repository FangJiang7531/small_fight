import assert from 'node:assert/strict'
import {phones,mobile,tap,read} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import {HEROES,HERO_QUALITY} from '../src/content.js'
import {upcoming} from '../src/chronicle.js'

await mobile('cinema',async({open,shot})=>{
  for(const size of phones){
    const s=createWorld()
    s.stage=41;s.chronicle.marks=8;s.chronicle.edicts=1
    const p=await open(size,s,{file:size[0]===430})
    const popup=p.locator('#popup')
    const before=await read(p)
    await tap(p,'open:heroes','hero:8')
    await shot(p,'stage')
    const screen=p.locator('.port-theater')
    const phase=name=>p.locator('.port-theater[data-phase="'+name+'"]').waitFor()
    for(const i of size[0]===390?[1,2,4,8]:[8]){
      if(size[0]===390){await tap(p,'back','hero:'+i)}
      await tap(p,'heroPlay:'+i)
      await phase('approach')
      await shot(p,'back-'+HERO_QUALITY[i],i===8?1190:820)
      if(i===8){
        await phase('portrait')
        await shot(p,'king',520)
        assert.match(await screen.innerText(),new RegExp(HEROES[i].name))
      }
      // 长截图可能跨过演出尾帧。自然结束和手动跳过是两个独立的交互。
      await screen.waitFor({state:'detached',timeout:8500})
      assert.equal(await screen.count(),0)
      await tap(p,'response:0')
    }
    await tap(p,'heroPlay:8')
    await phase('approach')
    await tap(p,'skipShow')
    await screen.waitFor({state:'detached',timeout:900})
    await tap(p,'response:0')
    const after=await read(p)
    assert.deepEqual(after.heroes,before.heroes)
    assert.equal(after.bag.ticket,before.bag.ticket)
    await tap(p,'home','open:vault','tab:2','inspect:13')
    await shot(p,'view')
    await tap(p,'folioPlay:13')
    await phase('approach')
    await shot(p,'heaven',1060)
    await phase('portrait')
    await shot(p,'sword',515)
    await screen.waitFor({state:'detached'})
    assert.ok(await popup.locator('.art-zoom').isVisible())
    assert.equal((await read(p)).chronicle.edicts,1)
    await tap(p,'dismiss','tab:0')
    const planned=upcoming(s.chronicle,0,5)
    await tap(p,'reveal:0:5')
    await phase('approach')
    assert.equal(await screen.locator('.turn-leaf').count(),5)
    await shot(p,'deal',910)
    await phase('portrait')
    await shot(p,'five',1050)
    await screen.waitFor({state:'detached'})
    const earned=await read(p)
    assert.deepEqual(earned.chronicle.reads.slice(0,5).reverse(),planned)
    assert.equal(earned.chronicle.marks,3)
    assert.equal(await p.locator('.port-theater,canvas.insignia').count(),0)
    await tap(p,'dismiss','tab:1','reveal:1:1')
    await phase('approach')
    await p.reload()
    await p.locator('.forge-btn').waitFor()
    const restored=await read(p)
    assert.equal(restored.chronicle.edicts,0)
    assert.equal(restored.chronicle.sigils[8],1)
    assert.equal(restored.chronicle.marks,3)
    await p.close()
  }
})
