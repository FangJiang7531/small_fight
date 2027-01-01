import assert from 'node:assert/strict'
import {phones,mobile,tap,read} from './display-kit.mjs'
import {createWorld} from '../src/world.js'

const command=(p,key)=>p.locator('[data-rp="'+key+'"]:visible').last()
async function press(p,...keys){
  for(const key of keys){await command(p,key).tap();await p.waitForTimeout(55)}
}
async function fit(p){
  const bad=await p.locator('.rp-shell button:visible').evaluateAll(buttons=>buttons.filter(el=>{
    const b=el.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
    return b.height<32||b.width<32||!el.contains(hit)||el.scrollHeight>el.clientHeight+3
  }).map(el=>[el.dataset.rp,el.offsetWidth,el.offsetHeight,el.scrollHeight]))
  assert.deepEqual(bad,[],'实战控件应可触达、无裁切')
}
async function waitWave(p,n){
  await p.waitForFunction(n=>document.querySelector('.rp-wave-no')?.textContent.includes('第 '+n+' /')&&
    document.querySelector('[data-rp=wave]')?.disabled===false,n,{timeout:22000})
}

await mobile('rampart',async({open,shot})=>{
  for(const size of phones){
    const s=createWorld(),width=size[0]
    s.stage=80;s.settings.lowMotion=width===430
    if(width>320){
      const count=width===390?7:11
      s.rampart.wins=count;s.rampart.focus=count
      s.rampart.marks.fill(7,0,count);s.rampart.best.fill(12,0,count)
    }
    const p=await open(size,s,{file:width===430})
    p.setDefaultTimeout(15000)
    await tap(p,'open:adventure','open:rampart')
    await shot(p,'01-post')
    await tap(p,'rampart:guide');await shot(p,'02-guide')
    await tap(p,'dismiss','rampart:orders');await shot(p,'03-orders')
    if(width===320)await tap(p,'dismiss')
    else await tap(p,'rampart:set:1')
    await tap(p,'rampart:go')
    await shot(p,'04-map');await fit(p)
    await press(p,'scout')
    await p.locator('.rp-waves button').last().tap()
    await shot(p,'04-scout')
    await press(p,'resume','auto')
    if(width===320){
      await press(p,'build:0','build:1','pad:0','priority')
      assert.equal((await read(p)).rampart.active.towers[0].priority,1)
      await press(p,'priority','priority','wave','spell')
      await shot(p,'05-aim')
      const board=await p.locator('.rp-field').boundingBox()
      await p.touchscreen.tap(board.x+board.width*.18,board.y+board.height*.15)
      assert.match(await p.locator('.rp-spell').textContent(),/秒/)
      await press(p,'pause');await shot(p,'06-pause')
      await press(p,'review')
      await shot(p,'06-paused-report')
      assert.match(await p.locator('.rp-situation').textContent(),/陨火命中 [01] \/ 1/)
      await press(p,'reviewBack')
      await press(p,'leave')
      const before=(await read(p)).rampart.active
      assert.equal(before.wave,0);assert.equal(before.kills,0);assert.equal(before.funds,35)
      await p.reload();await p.locator('.forge-btn').waitFor()
      await tap(p,'open:adventure','open:rampart','rampart:go')
      assert.deepEqual((await read(p)).rampart.active,before)
      await press(p,'pace','pace','wave')
      await waitWave(p,2)
      await press(p,'pad:0','upgrade','wave')
      await waitWave(p,3)
      await press(p,'pad:1','upgrade','wave')
      await command(p,'next').waitFor({timeout:22000})
      await shot(p,'07-reward',1000)
      const after=(await read(p)).rampart
      assert.equal(after.marks[0],7);assert.equal(after.active,null)
      await press(p,'review')
      await shot(p,'08-review',790)
      assert.match(await p.locator('.rp-situation').textContent(),/击退 21 名/)
      await press(p,'review:0')
      await shot(p,'09-review-wave',570)
      assert.match(await p.locator('.rp-situation').textContent(),/击退 6 名/)
      await p.keyboard.press('Escape')
      await command(p,'next').waitFor({timeout:2400})
      assert.deepEqual((await read(p)).rampart,after)
      await p.locator('.rp-card [data-inspect=firepot]').tap()
      await p.locator('#object-info [data-peek-close]').tap()
      await press(p,'next')
      assert.equal((await read(p)).rampart.active.id,1)
      await press(p,'pause','leave')
    }else{
      await press(p,'build:2','pad:0','upgrade')
      await shot(p,'05-branch');await fit(p)
      if(width===430){
        await press(p,'upgrade:1')
        assert.equal((await read(p)).rampart.active.towers[0].path,1)
        await shot(p,'06-specialty');await fit(p)
      }
      await press(p,'sellPrompt','sell')
      assert.equal((await read(p)).rampart.active.towers[0],null)
      await press(p,'pause','retryPrompt','retry','build:2','build:3','wave')
      await shot(p,'07-dual',2200);await fit(p)
      await press(p,'pause','leave')
    }
    await tap(p,'rampart:abandon','response:1')
    assert.equal((await read(p)).rampart.active,null)
    await p.close()
  }
})
