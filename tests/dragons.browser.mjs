import assert from 'node:assert/strict'
import {phones,mobile,read,tap,control} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import {SAVE_KEY} from '../src/save.js'
import {artOf} from '../src/dragon-bond.js'
import {DRAGONS} from '../src/content.js'

await mobile('dragons',async({open,shot})=>{
  for(const size of phones.filter(([w])=>!process.argv[2]||String(w)===process.argv[2])){
    const s=createWorld()
    s.stage=41;s.keep=19;s.bag.coin=60000;s.bag.scale=300
    s.heroes[0]=58;s.trained.fill(30);s.gear.fill(40)
    s.settings.autoSkill=false
    const p=await open(size,s,{file:size[0]===430})
    await tap(p,'open:heroes','open:dragon')
    await shot(p,'fire')
    await tap(p,'arts:0')
    assert.equal(await control(p,'tune:0:1').count(),0)
    await shot(p,'gated')
    await tap(p,'dismiss')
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
    if(size[0]===430)assert.equal(await p.evaluate(key=>JSON.parse(history.state[key]).dragon,SAVE_KEY),i)
    await shot(p,'deployed')
    await p.reload()
    await p.locator('.forge-btn').waitFor()
    assert.equal((await read(p)).dragon,i)
    await tap(p,'fight:story')
    const card=p.locator('.bv-d.is-ready')
    await card.waitFor({timeout:13000}).catch(async error=>{
      const {dragon,settings,stage}=await read(p)
      console.log({dragon,settings,stage,screen:(await p.locator('#battle').innerText()).slice(0,200)})
      await shot(p,'failed',0)
      throw error
    })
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
    assert.match(await p.locator('.bv-result').innerText(),/默契 \+3/)
    assert.equal((await read(p)).bond.xp[i],3)
    await shot(p,'victory',490)
    const rect=await next.boundingBox()
    assert.ok(rect.y>=0&&rect.y+rect.height<=size[1])
    await next.tap()
    await p.locator('.bv-title').waitFor()
    await p.close()
    s.dragons.fill(6);s.bond.xp.fill(15)
    s.dragon=size[0]===320?0:size[0]===390?1:2
    const other=await open(size,s,{file:size[0]===430})
    const d=s.dragon,k=size[0]===430?1:2
    await tap(other,'open:heroes','open:dragon','arts:'+d)
    await shot(other,'dragon-art')
    await tap(other,'tune:'+d+':'+k)
    assert.equal((await read(other)).bond.path[d],k)
    await other.reload()
    await other.locator('.forge-btn').waitFor()
    await tap(other,'fight:story')
    const skill=other.locator('.bv-d.is-ready')
    await skill.waitFor({timeout:11500})
    assert.match(await skill.innerText(),new RegExp(artOf(d,k).skill))
    await skill.tap()
    await shot(other,'special',249)
    await other.close()
  }
})
