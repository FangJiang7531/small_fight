import assert from 'node:assert/strict'
import {mobile,phones,tap,control,read} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import {RANK_SOUND, RANK_GESTURE} from '../src/rank-art.js'
await mobile('regalia',async ({open,shot})=>{
  for(const size of phones){
    const s=createWorld()
    s.settings.muted=false
    s.settings.lowMotion=size[0]===320
    const p=await open(size,s,{file:size[0]===430})
    await p.evaluate(()=>{
      const play=HTMLMediaElement.prototype.play
      window.qaPlayed=[]
      HTMLMediaElement.prototype.play=function(){window.qaPlayed.push(this.src);return play.call(this)}
    })
    await tap(p,'open:kit:0:0','tab:2')
    await shot(p,'set-list')
    const before=await read(p)
    await tap(p,'regalia:1:0')
    const dialog=p.locator('.armory-display')
    for(let q=1;q<=6;q++){
      if(q>1)await tap(p,'regalia:'+q+':0')
      assert.equal(await dialog.getAttribute('data-quality'),String(q))
      assert.match(await p.locator('.specimen-title small').innerText(),new RegExp(RANK_GESTURE[q]))
      assert.equal(await p.locator('.sample-slots button').count(),6)
      if(!s.settings.lowMotion){
        await p.locator('.atelier canvas').waitFor({state:'visible'})
        await shot(p,'burst-'+q,[0,370,420,470,798,560,660][q])
        if(size[0]===390)assert.ok(await p.evaluate(key=>window.qaPlayed.some(n=>n.endsWith(key+'.mp3')),RANK_SOUND[q]),RANK_SOUND[q])
        if(await control(p,'skipShow').isVisible())await tap(p,'skipShow')
      }
      assert.equal(await p.locator('.atelier canvas').count(),0)
      if(size[0]!==430)await shot(p,'settled-'+q,135)
    }
    await tap(p,'regalia:6:2')
    assert.match(await p.locator('.specimen-title b').innerText(),/天穹胸甲/)
    await tap(p,'response:1')
    assert.equal(await dialog.getAttribute('data-quality'),'6')
    await tap(p,'response:2')
    assert.ok(await control(p,'temper:2').isVisible())
    const after=await read(p)
    assert.deepEqual(after.chronicle.armor,before.chronicle.armor)
    assert.deepEqual(after.bag,before.bag)
    assert.deepEqual(after.purchases,before.purchases)
    await tap(p,'home','open:heroes')
    await shot(p,'heroes')
    await p.close()
  }
})
