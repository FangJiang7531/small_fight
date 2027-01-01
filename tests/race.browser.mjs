import assert from 'node:assert/strict'
import {phones,mobile,tap,control,read} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import {reviewLog} from './sky-review.mjs'
import {course,Race,centerAt} from '../src/race/course.js'
import {openRun,exportRun} from '../src/race/replay.js'
import {startRace,finishRace} from '../src/race/progress.js'

function drive(f){
  while(!f.finished)f.step(f.gate?centerAt(f.gate,f.tick,f.x):0,true)
  return f
}

await mobile('race',async({open,shot})=>{
  for(const size of phones){
    const s=createWorld()
    s.stage=92;s.dragons=[1,4,3]
    finishRace(s,drive(startRace(s,2,2)))
    const p=await open(size,s,{file:size[0]===430})
    const btn=key=>p.locator('[data-race="'+key+'"]:visible').last()
    const active=p.locator('.race-shell')
    const go=async(...keys)=>{for(const key of keys){await btn(key).tap();await p.waitForTimeout(68)}}
    await tap(p,'open:adventure','open:race')
    await shot(p,'start')
    await tap(p,'air:guide')
    await shot(p,'guide')
    await tap(p,'dismiss','tab:2','air:pilot:1')
    await shot(p,'sakura')
    await tap(p,'air:codes','response:0')
    const code=await p.locator('#request-value').inputValue()
    assert.equal(code,s.race.records[2])
    await tap(p,'response:0','tab:3','air:go')
    await btn('resume').waitFor()
    await shot(p,'week')
    await reviewLog(p,'race')
    await go('resume')
    await shot(p,'weekly',860)
    await go('pause')
    await shot(p,'pause')
    await reviewLog(p,'race')
    await go('back')
    await tap(p,'tab:1','air:go')
    await go('resume')
    await shot(p,'polar',1660)
    await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await btn('resume').waitFor()
    await go('back')
    await tap(p,'tab:0','air:codes','response:0')
    await p.locator('#request-value').fill('FW1.fake.wrong')
    await tap(p,'response:1')
    assert.equal(await control(p,'air:watch').count(),0)
    const friend=drive(new Race(course(0),2))
    await tap(p,'air:import')
    await p.locator('#request-value').fill(exportRun(friend))
    await tap(p,'response:1')
    await shot(p,'opponent')
    await tap(p,'air:watch')
    await go('resume','boost','boost')
    await shot(p,'playback',820)
    if(size[0]===390){
      await btn('retry').waitFor({timeout:24000})
      await shot(p,'watched')
      await reviewLog(p,'race')
      assert.equal((await read(p)).race.races,1)
      await go('retry','resume')
      const rect=await active.locator('canvas').boundingBox()
      const pointer=async x=>p.touchscreen.tap(rect.x+rect.width*(210+2.27*x)/420,rect.y+rect.height*.77)
      await shot(p,'flight',1220)
      for(const [i,g] of friend.route.gates.entries()){
        await pointer(g.x)
        await p.waitForFunction(m=>parseInt(document.querySelector('.race-shell .sky-banner b').textContent,10)>=m,Math.floor(g.z/60)+1,{timeout:7000})
        if(await active.locator('.sky-breath.charged').count())await go('boost')
        if(i===1)await shot(p,'boost',60)
      }
      await btn('watch').waitFor()
      await shot(p,'finish',880)
      await reviewLog(p,'race',true)
      const after=await read(p)
      assert.equal(after.race.races,2)
      assert.ok(openRun(after.race.records[0]).passed>=16)
      assert.equal(after.race.medals[0],3)
      await go('watch','resume')
      await go('pause','back')
      await tap(p,'air:forget','air:share')
      assert.equal(await p.locator('#request-value').inputValue(),after.race.records[0])
      await tap(p,'response:0')
      await p.reload();await p.locator('.forge-btn').waitFor()
      assert.deepEqual((await read(p)).race,after.race)
    }else{
      await go('pause','back')
      await tap(p,'air:forget','air:go')
      await go('resume')
      await shot(p,'flight',1300)
      await go('pause','back')
      assert.equal((await read(p)).race.races,1)
    }
    await p.close()
  }
})
