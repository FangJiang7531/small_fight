import assert from 'node:assert/strict'
import {phones,mobile,tap,read} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import {reviewLog} from './sky-review.mjs'
import {enterHunt,huntTurn} from '../src/hunt/progress.js'

const commands=[[8,4,0,3],[8,0,0,7,0],[1,8,7,4,8,8,3],[5,10,8,8,4,0,3,0],
  [5,0,4,8,4,7,0,4,0,3],[0,1,4,6,0,3,4,0,4,4,11],[4,8,5,3,5,0,4,11,5,0,3],
  [5,0,1,7,5,8,8,7,0,1,4,7,8,8],[8,5,11,5,1,4,0,7,5,5,0,3,5,0,7]]
const preset=(s,id,orders)=>{
  enterHunt(s,id,0,0,0)
  for(const [t,code] of orders.entries())huntTurn(s,t,code>>2,code%4)
}
await mobile('hunt',async({open,shot})=>{
  for(const size of phones){
    const s=createWorld()
    s.stage=240;s.heroes.fill(1);s.dragons.fill(1);s.settings.lowMotion=size[0]===430
    const p=await open(size,s,{file:size[0]===430})
    const get=k=>p.locator('[data-hunt="'+k+'"]:visible').last()
    const press=async(...keys)=>{for(const key of keys){await get(key).tap();await p.waitForTimeout(55)}}
    const act=async(n,effect='')=>{
      await press('lane:'+(n>>2),'do:'+n%4)
      if(effect)await shot(p,effect,245)
      await p.locator('.duel-screen:not(.acting)').waitFor()
    }
    await tap(p,'open:adventure','open:hunt')
    await shot(p,'entry')
    await tap(p,'hunt:hero');await shot(p,'hero')
    await tap(p,'hunt:sethero:0','hunt:dragon','hunt:setdragon:0','hunt:style')
    await shot(p,'style')
    await tap(p,'hunt:setstyle:0','hunt:go')
    await shot(p,'opening')
    await press('detail');await shot(p,'detail');await press('resume')
    await act(8)
    assert.equal((await read(p)).hunt.active.orders.length,1)
    await p.reload()
    await p.locator('.forge-btn').waitFor()
    await tap(p,'open:adventure','open:hunt')
    await shot(p,'resume')
    await tap(p,'hunt:go')
    await shot(p,'turn-2')
    await press('back');await shot(p,'pause');await press('resume')
    const widths=await p.locator('.duel-bar i').evaluateAll(list=>list.map(i=>Math.round(100*i.getBoundingClientRect().width/(i.parentElement.offsetWidth-2))))
    assert.deepEqual(widths,[78,60,100])
    await act(4);await act(0)
    await shot(p,'exposed')
    await act(3,s.settings.lowMotion?'':'strike')
    await get('next').waitFor()
    await shot(p,'victory',870)
    await reviewLog(p,'hunt',true)
    const after=await read(p)
    assert.equal(after.hunt.medals[0],7)
    assert.equal(after.hunt.active,null)
    assert.deepEqual(after.hunt.bests[0].orders,[8,4,0,3])
    await press('next')
    await press('back','leave')
    await tap(p,'hunt:abandon','response:1','hunt:select:0','hunt:replay')
    await press('step')
    await p.locator('.duel-screen:not(.acting)').waitFor()
    await press('prior')
    await shot(p,'rewind')
    await press('play')
    await get('again').waitFor({timeout:11000})
    await press('leave')
    assert.deepEqual((await read(p)).hunt,after.hunt)
    for(let k=1;k<4;k++){
      await tap(p,'tab:'+k,'hunt:go')
      await shot(p,'boss-'+k)
      await act(k===3?4:5)
      await shot(p,'warning-'+k)
      await press('back','leave')
      await tap(p,'hunt:abandon','response:1')
    }
    await p.close()
  }
  const s=createWorld()
  s.stage=240;s.settings.lowMotion=true
  preset(s,9,commands[6]);preset(s,10,commands[7])
  const p=await open(phones[1],s)
  await tap(p,'open:adventure','open:hunt','tab:3','hunt:select:11','hunt:go')
  for(const [i,n] of commands[8].entries()){
    if([0,4,9,14].includes(i))await shot(p,'final-'+i)
    await p.locator('[data-hunt="lane:'+(n>>2)+'"]').tap()
    await p.locator('[data-hunt="do:'+n%4+'"]').tap()
  }
  assert.equal((await read(p)).hunt.medals[11],7)
  await shot(p,'final-result')
  await reviewLog(p,'hunt',true)
  await p.close()
})
