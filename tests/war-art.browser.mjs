import {phones,mobile,control,read,tap} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import {WAR_ART} from '../src/war-art.js'
import assert from 'node:assert/strict'

await mobile('seals',async({open,shot})=>{
  for(const size of phones){
    const s=createWorld()
    s.stage=169;s.keep=26;s.chronicle.armor.fill(156)
    s.settings.autoSkill=false;s.settings.speed=size[0]===320?3:1
    s.settings.lowMotion=size[0]===430
    s.heroes[0]=84;s.trained.fill(63);s.gear.fill(44)
    const file=size[0]===430
    const p=await open(size,s,{file})
    await tap(p,'open:kit:0:0','tab:2')
    await shot(p,'album')
    await tap(p,'seal:2')
    assert.equal((await read(p)).chronicle.seal,2)
    await p.reload()
    await tap(p,'open:kit:0:0','tab:2')
    assert.match(await p.locator('.seal-head').innerText(),/潮燕双飞/)
    await tap(p,'seal:0')
    assert.match(await p.locator('.seal-head').innerText(),/天穹星阵/)
    await control(p,'seal:6').scrollIntoViewIfNeeded()
    await shot(p,'star')
    await p.close()
    const list=size[0]===390?[1,2,3,4,5,6]:size[0]===320?[5,6]:[6]
    for(const q of list){
      s.chronicle.seal=q
      const page=await open(size,s,{file})
      await tap(page,'fight:story')
      const caption=page.locator('.bv-casts b').filter({hasText:WAR_ART[q].name})
      await caption.waitFor({state:'visible',timeout:6500})
      await shot(page,'seal-'+q,s.settings.lowMotion?98:[0,482,260,331,280,446,489][q])
      if(q===6){
        await page.locator('[data-battle="auto"]').tap()
        if(s.settings.speed===1)for(let i=0;i<2;i++)await page.locator('[data-battle="speed"]').tap()
        const report=page.locator('[data-battle="report"]')
        await report.waitFor({timeout:39000})
        await report.tap()
        assert.match(await page.locator('.bv-seal-note').innerText(),/天穹星阵 ×\d+.*护盾/)
        assert.equal(await page.locator('.bv-source').filter({hasText:'天穹星阵'}).count(),1)
        await shot(page,'results')
      }
      await page.close()
    }
  }
})
