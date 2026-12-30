import assert from 'node:assert/strict'
import {mobile,phones,control,tap,read} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import {routes,holdLoot,orderStatus,chartRows} from '../src/voyage/chart.js'

const port=p=>tap(p,'open:adventure','open:travel')
const shape=async p=>{
  const data=await p.evaluate(()=>{
    const map=document.querySelector('.vx-atlas').getBoundingClientRect(),failures=[]
    const main=document.querySelector('.sheet-main').getBoundingClientRect()
    if(map.bottom>main.bottom+1||map.top<main.top-1)failures.push('海图被裁切')
    for(const button of document.querySelectorAll('.vx-atlas button,.vx-toolbar button')){
      const b=button.getBoundingClientRect()
      if(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('button')!==button||b.height<33)failures.push(button.dataset.a)
    }
    return failures
  })
  assert.deepEqual(data,[],'海图或触控区域异常')
}
await mobile('voyage',async({open,shot})=>{
  for(const size of phones){
    const small=size[0]===320,full=size[0]===390
    const s=createWorld()
    s.stage=small?10:42;s.tripsDone=small?0:3
    s.settings.speed=3;s.settings.lowMotion=size[0]===430
    s.keep=21;s.heroes.fill(60);s.dragons.fill(26);s.trained.fill(22);s.team=[0,2,7]
    s.gear=[18,16,20,16];s.army=[6,7,5,6,6,6]
    const p=await open(size,s)
    await port(p)
    await shot(p,'01-选海域');await shape(p)
    await tap(p,'voyage:sea:2')
    assert.equal(await control(p,'embark').isDisabled(),small)
    if(small){await shot(p,'02-海域条件');await tap(p,'voyage:sea:0')}
    await tap(p,'voyage:fleet')
    await shot(p,'03-飞艇')
    await tap(p,small?'response:0':'response:2','voyage:order')
    await shot(p,'04-委托')
    await tap(p,'response:1','embark')
    await shot(p,'05-分岔');await shape(p)
    let v=(await read(p)).travel
    assert.equal(v.order,1)
    assert.equal(v.hull,small?0:2)
    assert.equal(await p.locator('.vx-stop').count(),chartRows(v).flat().length)
    if(s.settings.lowMotion)assert.equal(await p.locator('.vx-atlas').evaluate(e=>e.getAnimations({subtree:true}).length),0)
    await tap(p,'voyage:look:1')
    await shot(p,'06-圣坛')
    await tap(p,'route:1:0')
    await shot(p,'07-停靠',900);await shape(p)
    v=(await read(p)).travel
    assert.deepEqual(v.trace,[1]);assert.equal(v.bless.length,1)
    await tap(p,'voyage:look:1')
    await shot(p,'08-已获祝福')
    await tap(p,'dismiss','voyage:bless')
    await shot(p,'09-风脉共鸣')
    await tap(p,'dismiss','voyage:cargo')
    await shot(p,'10-清单')
    await tap(p,'dismiss','voyage:order','response:1')
    await shot(p,'10a-金色航路');await shape(p)
    assert.equal(await p.locator('.vx-stop.advised').count(),small?5:7)
    assert.deepEqual((await read(p)).travel,v)
    await tap(p,'voyage:order','response:1','open:army:2','back')
    await p.reload()
    await p.locator('.forge-btn').waitFor()
    await port(p)
    assert.deepEqual((await read(p)).travel,v)
    await tap(p,'voyage:guide')
    await shot(p,'11-航志')
    if(!full){
      await tap(p,'response:0','response:0')
      assert.deepEqual((await read(p)).travel,v)
      await tap(p,'voyage:guide','response:0','response:1')
      assert.equal((await read(p)).travel,null)
      assert.equal((await read(p)).tripsDone,s.tripsDone)
      await p.close()
      continue
    }
    await tap(p,'dismiss')
    const closed=chartRows(v)[1].find(a=>!routes({travel:v}).some(b=>b.id===a.id))
    await tap(p,'voyage:look:'+closed.id)
    assert.match(await p.locator('#popup').innerText(),/航路不通/)
    await tap(p,'dismiss')
    for(let step=1;step<8;step++){
      const state=await read(p)
      assert.equal(state.travel.step,step)
      const options=routes(state),i=[options.findIndex(n=>n.type==='elite'),options.findIndex(n=>[1,5].includes(step)&&n.x===50),options.findIndex(n=>!n.battle),0].find(a=>a>=0)
      const node=options[i]
      if(i!==state.travel.route)await tap(p,'voyage:look:'+node.id)
      await shape(p)
      if(step===7){
        await shot(p,'12-决战')
        await tap(p,'voyage:order')
        await shot(p,'13-已锁委托')
        await tap(p,'dismiss')
      }
      await tap(p,'route:'+i+':'+step)
      if(node.battle){
        await p.locator('.bv-result.is-victory').waitFor({timeout:25000})
        if(step===7){
          await shot(p,'14-返航结算',590)
          const expected=holdLoot(state.travel),end=await read(p)
          for(const k of ['star','book','ore','scale'])assert.equal(end.bag[k]-state.bag[k],expected[k])
          assert.equal(orderStatus(state.travel).done,true)
          assert.match(await p.locator('.bv-special').innerText(),/护航先锋达成/)
        }
        await p.locator('.bv-result [data-battle=back]').tap()
        await p.locator('.vx-atlas').waitFor()
      }
    }
    const result=await read(p)
    assert.equal(result.travel,null)
    assert.equal(result.tripsDone,s.tripsDone+1)
    assert.equal(result.today.trips,1)
    await shot(p,'15-再次启航')
    await p.close()
  }
})
