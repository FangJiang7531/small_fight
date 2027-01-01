import assert from 'node:assert/strict'
import {mobile,phones,tap,read,control} from './display-kit.mjs'
import {createWorld,lineup,fighterStats,upgradeInfo} from '../src/world.js'

async function swipe(p,direction){
  const {x,y,width:w,height:h}=await p.locator('.hs-stage').boundingBox()
  await p.mouse.move(x+w*.5,y+h*.4)
  await p.mouse.down()
  await p.mouse.move(x+w*(.5+direction*.3),y+h*.4,{steps:5})
  await p.mouse.up()
}

await mobile('heroes',async({open,shot})=>{
  for(const size of phones){
    const s=createWorld()
    s.stage=1
    s.bag.ticket=8
    s.bag.star=100
    const p=await open(size,s,{file:size[0]===430})
    await tap(p,'open:heroes')
    await shot(p,'01-roster',570)
    assert.equal(await p.locator('.hs-card').count(),s.heroes.length)
    await tap(p,'hero:1')
    await shot(p,'02-hire',530)
    await p.locator('[data-hs-cast]').tap()
    await shot(p,'02-trial',970)
    await p.locator('.hs-rehearsal').waitFor({state:'detached'})
    await p.locator('.hs-inspect').tap()
    await p.locator('#object-info:not([hidden])').waitFor()
    await p.keyboard.press('Escape')
    await p.locator('.hs-cost [data-inspect=ticket]').tap()
    await p.locator('#object-info:not([hidden])').waitFor()
    await p.keyboard.press('Escape')
    await swipe(p,-1)
    await control(p,'art:2').waitFor()
    await shot(p,'03-locked',530)
    await swipe(p,1)
    await tap(p,'hire:1','dismiss')
    const before=await read(p)
    assert.equal(before.heroes[1],1)
    await shot(p,'04-upgrade')
    await tap(p,'coach:noted')
    assert.ok((await read(p)).harbor.noted.includes('hero'))
    const stats=async()=>p.locator('.hs-stats b').allTextContents()
    const unit=fighterStats(lineup(before),'h',1)
    assert.deepEqual((await stats()).slice(0,2),[String(unit.hp),String(unit.atk)])
    const cost=upgradeInfo(before,'heroes',1).cost
    await tap(p,'up:heroes:1')
    const raised=await read(p)
    assert.equal(raised.heroes[1],2)
    assert.equal(before.bag.coin-raised.bag.coin,cost.coin)
    await tap(p,'tab:1')
    await shot(p,'05-star')
    await tap(p,'up:stars:1')
    assert.equal((await read(p)).stars[1],1)
    await tap(p,'back')
    await p.locator('.hs-roster').waitFor()
    await p.close()
  }
  const s=createWorld()
  s.stage=41
  s.settings.lowMotion=true
  s.keep=20
  s.heroes.fill(100)
  s.stars.fill(9)
  s.team=[0,2,8]
  s.bag.coin=s.bag.food=999999
  const p=await open(phones[0],s)
  await tap(p,'open:heroes')
  await shot(p,'06-veteran')
  await p.locator('.hs-card[data-a="hero:0"]').tap()
  for(let i=0;i<s.heroes.length;i++){
    assert.equal(await control(p,'heroPlay:'+i).count(),0)
    await p.locator('[data-hs-cast="'+i+'"]').tap()
    assert.equal(await p.locator('.hs-rehearsal').evaluate(e=>getComputedStyle(e).animationName),'none')
    await shot(p,'07-static-'+i)
    assert.ok(await p.locator('.hs-stats>div').evaluateAll(cells=>cells.every(cell=>cell.scrollWidth<=cell.clientWidth+1)),
      '后期属性不能越过相邻列')
    await p.locator('.hs-rehearsal').tap()
    await p.locator('.hs-arrow.next').tap()
  }
  await control(p,'art:0').waitFor()
  await p.close()
})
