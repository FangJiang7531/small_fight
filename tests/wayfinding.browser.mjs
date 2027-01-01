import assert from 'node:assert/strict'
import {mobile,tap,read} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import {TECH,GEAR,TROOPS} from '../src/content.js'
const go=p=>p.locator('#object-info footer .grow').tap()
const entry=(p,selector)=>p.locator(selector+':visible').first()
await mobile('directions',async({open,shot})=>{
  for(const size of [[320,480],[360,640],[390,844],[430,932]]){
    const p=await open(size,createWorld(),{file:size[0]===430})
    const quiet=size[0]===320
    if(quiet){
      await p.emulateMedia({reducedMotion:'reduce'})
      await p.locator('#game.reduced').waitFor()
      assert.equal((await read(p)).settings.lowMotion,false)
    }
    await shot(p,'01-arrive')
    const controls=await p.evaluate(()=>{
      const measure=selector=>document.querySelector(selector).getBoundingClientRect()
      const skip=measure('.pico-skip')
      const protectedPoint=document.elementFromPoint(skip.x+skip.width/2,skip.y-3)?.closest('button')?.dataset.a
      return {height:skip.height,width:skip.width,gauge:measure('.fire-gauge').height,currency:measure('.currency').height,protectedPoint}
    })
    assert.ok(controls.height>=36&&controls.width>=36&&controls.gauge>=26&&controls.currency>=31)
    assert.notEqual(controls.protectedPoint,'gather:plain')
    if(quiet){
      await p.touchscreen.tap(254,84)
      assert.equal((await read(p)).today.taps,0)
      assert.equal((await read(p)).bag.firepot,80)
    }
    await p.locator('.terrain').tap()
    await p.waitForTimeout(75)
    if(quiet){
      const count=await p.evaluate(()=>document.getAnimations().filter(a=>a.constructor.name==='Animation'&&a.playState==='running').length)
      assert.equal(count,0)
      await p.emulateMedia({reducedMotion:'no-preference'})
      await p.locator('#game:not(.reduced)').waitFor()
    }
    await p.locator('.fire-gauge').tap()
    await p.locator('.sheet[data-page=furnace]').waitFor()
    await tap(p,'home')
    if(!quiet||await p.locator('.pico-skip').isVisible())await p.locator('.pico-skip').tap()
    await p.locator('.pico-coach').waitFor({state:'hidden'})
    await tap(p,'open:bag','resource:feather')
    assert.match(await p.locator('#object-info').innerText(),/通关 1-1/)
    await shot(p,'02-feather')
    await go(p)
    await p.locator('[data-a="fight:story:1"]').waitFor()
    await shot(p,'03-first')
    assert.equal((await read(p)).bag.feather,5)
    assert.equal((await read(p)).today.taps,1)
    await p.close()
  }
  const s=createWorld()
  Object.assign(s,{stage:41,keep:19})
  s.heroes[0]=58;s.gear.fill(15);s.trained.fill(14)
  const p=await open([390,844],s)
  await tap(p,'open:army','tab:3','muster:current','muster:sub:0','muster:add:1')
  const getCounts=()=>p.locator('.mu-edit>b').allTextContents()
  const before=await getCounts()
  await entry(p,'.mu-thumbnail[data-inspect="troop:1"]').tap()
  await go(p)
  assert.equal(await p.locator('.mu-intro strong').innerText(),TROOPS[1].name)
  await tap(p,'tab:3')
  assert.deepEqual(await getCounts(),before)
  await shot(p,'04-draft')
  await tap(p,'tab:0')
  for(const [i,t] of TROOPS.entries()){
    await tap(p,'muster:pick:'+i)
    await entry(p,'.unit-pic').tap()
    assert.equal(await p.locator('#object-info .object-path').first().getAttribute('data-destination'),'army:0:'+i)
    await go(p)
    assert.equal(await p.locator('.mu-intro strong').innerText(),t.name)
  }
  await entry(p,'.unit-pic').tap()
  await p.locator('#object-info .object-path').nth(1).tap()
  assert.equal(await p.locator('.sheet').getAttribute('data-tab'),'1')
  assert.equal(await p.locator('.mu-intro strong').innerText(),TROOPS.at(-1).name)
  await tap(p,'home')
  for(const [k,icon,names] of [['forge','.ct-artifact',GEAR],['research','.ct-book',TECH]]){
    await tap(p,'open:menu','open:'+k)
    for(const [i,[name]] of names.entries()){
      if(i)await tap(p,'tab:'+i)
      await entry(p,icon).tap()
      assert.equal(await p.locator('#object-info .object-path').first().getAttribute('data-destination'),k+':'+i)
      await go(p)
      assert.equal(await p.locator('.ct-title b').innerText(),name)
    }
    await shot(p,'05-'+k);await tap(p,'home')
  }
  await tap(p,'open:bag','tab:1','peek:foe:0')
  await p.locator('#object-info .object-path').first().tap()
  await p.locator('[data-a="fight:story:1"]').waitFor()
  await shot(p,'06-foe')
  await tap(p,'home','open:bag','resource:feather')
  await go(p)
  await tap(p,'sweep:1')
  assert.equal((await read(p)).bag.feather,s.bag.feather-1)
  await p.close()
})
