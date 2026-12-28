import {phones,mobile,read,tap,control} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import {SIGILS} from '../src/chronicle.js'
import assert from 'node:assert/strict'

await mobile('folio',async({open,shot})=>{
  for(const size of phones){
    const s=createWorld()
    s.stage=45;s.chronicle.sigils.fill(1);s.chronicle.sigils[3]=0;s.settings.lowMotion=size[0]===430
    const p=await open(size,s,{file:size[0]===430})
    await tap(p,'open:vault','tab:2','inspect:3')
    await shot(p,'wind')
    const popup=p.locator('#popup')
    assert.equal(await popup.locator('.page-motes').count(),s.settings.lowMotion?0:1)
    assert.match(await popup.innerText(),/藏品预览/)
    await tap(p,'folioFull:3')
    await shot(p,'feather')
    const zoom=popup.locator('[data-zoom]')
    const move=async(dir=1)=>{
      const b=await popup.locator('[data-folio]').boundingBox()
      await p.mouse.move(b.x+b.width*.5,b.y+b.height*.41)
      await p.mouse.down()
      await p.mouse.move(b.x+b.width*(.5+.32*dir),b.y+b.height*.38,{steps:6})
      await p.mouse.up()
    }
    await zoom.tap()
    await move()
    assert.equal(await popup.locator('[data-folio]').getAttribute('data-folio'),'3')
    assert.ok(await popup.locator('[data-folio]').evaluate(el=>parseFloat(el.style.getPropertyValue('--panX'))>38))
    await shot(p,'zoom')
    await zoom.tap();await move(-1)
    await popup.locator('[data-folio="4"]').waitFor()
    await p.keyboard.press('ArrowRight')
    await popup.locator('[data-folio="5"]').waitFor()
    await shot(p,'lantern')
    await tap(p,'inspect:5','response:1')
    assert.deepEqual((await read(p)).chronicle.worn,[5])
    await shot(p,'gallery')
    await tap(p,'inspect:0')
    await p.keyboard.press('ArrowLeft')
    await popup.locator('[data-folio="7"]').waitFor()
    await shot(p,'instrument')
    assert.equal(await p.locator('#toast.show').count(),0)
    for(let i=0;i<8;i++){
      await popup.locator('.leaf-next').tap()
      assert.match(await popup.innerText(),new RegExp(SIGILS[i][0]))
      await popup.locator('img.star-paint').evaluate(pic=>pic.decode())
    }
    await tap(p,'dismiss','inspect:8')
    await move()
    await popup.locator('[data-folio="13"]').waitFor()
    await shot(p,'stars')
    await tap(p,'folioFull:13','folioFull:8')
    await shot(p,'crown')
    await tap(p,'dismiss')
    assert.equal((await read(p)).chronicle.marks,s.chronicle.marks)
    assert.deepEqual((await read(p)).chronicle.sigils,s.chronicle.sigils)
    assert.ok(await control(p,'tab:2').isVisible())
    await p.close()
  }
})
