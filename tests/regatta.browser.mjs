import assert from 'node:assert/strict'
import {phones,mobile,tap,read,control} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import {centerAt} from '../src/race/course.js'
import {startRace,finishRace} from '../src/race/progress.js'

function run(s,pilot,since){
  const f=startRace(s,3,pilot)
  while(!f.finished)f.step(f.gate?centerAt(f.gate,f.tick,f.x):0,f.tick>since)
  finishRace(s,f)
}
await mobile('regatta',async({open,shot})=>{
  const players=[]
  for(const [i,size] of phones.entries()){
    const s=createWorld()
    s.stage=52;s.name=['北风骑士','云上航海家','琉璃梦境'][i];s.dragons.fill(2)
    run(s,i,75*i);run(s,i,722+i*50)
    const p=await open(size,s)
    players.push(p)
    await tap(p,'open:guild','social:connect')
    if(!i){
      await tap(p,'social:create')
      await p.locator('#request-value').fill('流星航海团')
      await tap(p,'response:1')
    }else await tap(p,'social:join:1')
    await tap(p,'social:go:regatta:1')
    await shot(p,'join')
    await tap(p,'tab:0')
    await shot(p,'post')
    await tap(p,'social:windPost:0')
    await shot(p,'confirm')
    await tap(p,'response:0')
    assert.equal(await control(p,'social:windInfo:'+(i+1)).count(),0)
    await tap(p,'social:windPost:0','response:1')
    await control(p,'social:windInfo:'+(i+1)).waitFor()
    await tap(p,'social:windPost:1','response:1')
  }
  for(const p of players){
    await tap(p,'social:sync','tab:1')
    await p.getByText('首棒').first().waitFor()
    await shot(p,'relay')
    assert.equal(await p.locator('.relay-legs').first().locator('div').count(),3)
    await tap(p,'tab:2')
    await shot(p,'previous')
    await tap(p,'tab:0','social:windInfo:1')
    await p.locator('[data-a="social:windInfo:1"]').first().scrollIntoViewIfNeeded()
    await shot(p,'ranking')
    const before=await read(p)
    const fly=k=>p.locator('[data-race="'+k+'"]:visible').last().tap()
    await tap(p,'social:windWatch:1')
    await fly('resume')
    await shot(p,'recording',780)
    await fly('pause');await fly('back')
    await tap(p,'back','social:windChase:2')
    await fly('resume')
    await shot(p,'duel',950)
    await fly('pause');await fly('back')
    assert.deepEqual((await read(p)).race,before.race)
    await p.close()
  }
  const single=createWorld()
  single.stage=22
  const p=await open(phones[1],single,{file:true})
  await tap(p,'open:adventure','open:race','open:regatta')
  await shot(p,'local')
  await tap(p,'social:go:race:3')
  assert.ok(await control(p,'air:go').isVisible())
  await p.close()
})
