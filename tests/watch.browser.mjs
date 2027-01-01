import assert from 'node:assert/strict'
import {phones,mobile,tap,read,control} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import {RUNS} from '../src/watch/book.js'
import {rewind,DODGE,MOVE} from '../src/watch/run.js'
import {decodeSave} from '../src/save.js'

const button=(p,key)=>p.locator('[data-wn="'+key+'"]:visible').last()
const press=async(p,...keys)=>{
  for(const key of keys){await button(p,key).tap();await p.waitForTimeout(60)}
}
async function fit(p){
  const stretched=await p.locator('.wn-cast img:visible,.wn-option .wn-icon:visible').evaluateAll(images=>images.filter(el=>
    Math.abs(el.clientHeight-el.clientWidth)>2||el.clientWidth<29).map(el=>[el.parentNode.className,el.clientWidth,el.clientHeight]))
  assert.deepEqual(stretched,[],'武技和战斗键图片应保持原始比例')
  const bad=await p.locator('.wn-battle button:visible').evaluateAll(buttons=>buttons.filter(el=>{
    if(!el.closest('.wn-shade')&&document.querySelector('.wn-shade:not([hidden])'))return false
    const b=el.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
    return b.height<32||b.width<32||!el.contains(hit)||el.scrollHeight>el.clientHeight+3
  }).map(el=>[el.dataset.wn,el.offsetWidth,el.offsetHeight,el.scrollHeight]))
  assert.deepEqual(bad,[],'巡夜按键应能点击，内容完整')
}
const checkpoint=async p=>decodeSave(JSON.stringify(await read(p))).watch.active
await mobile('watch',async({open,shot})=>{
  for(const size of phones){
    const s=createWorld(),width=size[0]
    s.stage=width===390?2:1
    s.settings.lowMotion=width===430
    const p=await open(size,s,{file:width===430})
    p.setDefaultTimeout(15000)
    await shot(p,'00-home')
    await tap(p,'open:watch');await shot(p,'01-post')
    await tap(p,'watch:guide');await shot(p,'02-guide')
    await tap(p,'dismiss','watch:heroes');await shot(p,'03-leaders')
    assert.ok(await control(p,'watch:pilot:1').isDisabled())
    await tap(p,'watch:pilot:0','watch:site:2')
    await shot(p,'04-locked')
    assert.equal(await control(p,'watch:go').count(),0)
    await tap(p,'watch:site:0','watch:go')
    const field=p.locator('.wn-plane canvas')
    await field.waitFor()
    await p.waitForTimeout(420)
    const rect=await field.boundingBox()
    assert.ok(Math.abs(rect.width/rect.height-360/518)<.01,'地图比例应恒定')
    assert.ok(rect.width>size[0]*.72,'战场应占用绝大部分宽度')
    await fit(p)
    const x=rect.x+rect.width*.46,y=rect.y+rect.height*.56
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+60,y+48,{steps:3})
    await shot(p,'05-stick',170);await p.mouse.up()
    await press(p,'dash','pause')
    await shot(p,'06-pause');await fit(p)
    const paused=await checkpoint(p)
    assert.ok(paused.log.some(k=>k[1]===MOVE&&k[2]>0))
    assert.ok(paused.log.some(k=>k[1]===DODGE))
    await press(p,'shelter')
    await shot(p,'07-dock')
    assert.deepEqual(await checkpoint(p),paused)
    await p.reload();await p.locator('.forge-btn').waitFor()
    await tap(p,'open:watch','watch:go')
    await p.locator('.wn-choose-page').waitFor()
    await shot(p,'08-choose')
    await fit(p)
    const choose=await checkpoint(p)
    assert.equal(rewind(choose).stage,'choose')
    await press(p,'shelter')
    await tap(p,'watch:go')
    await p.locator('.wn-choose-page').waitFor()
    assert.deepEqual(await checkpoint(p),choose,'升级选项和剩余时间随存档恢复')
    if(width!==390){
      await press(p,'learn:0')
      await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
      await p.locator('.wn-pause-page').waitFor()
      assert.equal(rewind(await checkpoint(p)).arts[0],2)
      await press(p,'resume')
      await p.keyboard.press('Escape')
      await press(p,'shelter')
      await p.close()
      continue
    }
    const picks=[0,4,0,1,1,2,1,4,4,5]
    let learned=0
    while(await p.locator('.wn-choose-page').count()){
      assert.ok(learned<picks.length)
      if(learned===2){
        await shot(p,'09-bloom')
        assert.ok(await button(p,'learn:0').locator('strong').count())
      }
      await press(p,'learn:'+picks[learned++])
      if(learned===1)await press(p,'automatic')
      if(learned===3)await shot(p,'10-skills',800)
      if(learned===5)await shot(p,'11-crowd',1250)
      await p.locator('.wn-choose-page,.wn-end-page').first().waitFor()
    }
    await shot(p,'12-finish')
    const result=(await read(p)).watch
    assert.equal(result.active,null)
    assert.ok(result.records[0].mark>0)
    assert.equal(result.wins,1)
    await p.locator('.wn-end-page .jewel').first().tap()
    await p.locator('#object-info [data-peek-close]').tap()
    await p.locator('.wn-performance summary').tap()
    await shot(p,'13-report')
    await press(p,'next')
    await p.locator('.wn-plane canvas').waitFor()
    await press(p,'pause')
    assert.equal((await checkpoint(p)).id,1)
    assert.equal(await button(p,'automatic').getAttribute('aria-pressed'),'true')
    await press(p,'shelter')
    await p.close()
  }
  for(const [width,height,zone] of [[320,480,1],[360,720,2]]){
    const s=createWorld();s.stage=80;s.heroes.fill(4);s.dragons.fill(1);s.dragon=zone
    for(const m of RUNS.slice(0,11))s.watch.records[m.id]={mark:7,kills:m.quota,chain:18,time:m.arrival*30+1}
    s.watch.wins=11
    const p=await open([width,height],s,{file:true})
    await tap(p,'open:watch','tab:'+zone,'watch:site:'+(zone*4+3))
    await shot(p,'14-late')
    await tap(p,'watch:heroes','watch:pilot:8')
    await tap(p,'watch:go')
    await p.locator('.wn-plane canvas').waitFor()
    await shot(p,'15-canvas',1850)
    await p.locator('.wn-choose-page').waitFor({timeout:16500})
    await shot(p,'16-choose')
    const active=decodeSave(JSON.stringify(await read(p))).watch.active
    assert.equal(active.id,zone*4+3)
    assert.equal(active.pilot,8)
    assert.equal(active.dragon,zone)
    await p.locator('[data-wn=shelter]').tap()
    await tap(p,'watch:drop','response:1')
    assert.equal((await read(p)).watch.active,null)
    await p.close()
  }
})
