import assert from 'node:assert/strict'
import {phones,mobile,read,tap,control} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import {decodeSave,SAVE_KEY} from '../src/save.js'
import {reviewLog} from './sky-review.mjs'
import {ROUTES} from '../src/sky/chart.js'

const air=(p,k)=>p.locator('[data-air="'+k+'"]:visible')
const click=async(p,key)=>{await air(p,key).tap();await p.waitForTimeout(50)}
await mobile('sky',async({open,shot})=>{
  for(const [i,size] of phones.entries()){
    if(process.argv[2]&&size[0]!==Number(process.argv[2]))continue
    const s=createWorld()
    s.stage=45;s.keep=17;s.dragons=[2,2,2];s.dragon=0
    s.settings.lowMotion=i===2
    const p=await open(size,s,{file:i===2})
    if(i===0)await p.evaluate(()=>{
      window.airTracks=[]
      window.Audio=class extends Audio{constructor(...args){super(...args);window.airTracks.push(this)}}
    })
    await tap(p,'open:adventure')
    await shot(p,'route')
    await tap(p,'open:sky','tab:'+i,'skyPilot:'+i)
    await shot(p,'chart')
    await tap(p,'skyStop:11')
    assert.equal(await control(p,'skyStart').isDisabled(),true)
    await tap(p,'skyStop:0','skyGuide')
    await shot(p,'guide')
    await tap(p,'dismiss','skyStart')
    await air(p,'resume').waitFor()
    await shot(p,'start')
    await reviewLog(p,'sky')
    await click(p,'resume')
    await shot(p,'first',2850)
    if(i===0)await p.waitForFunction(()=>airTracks.some(a=>a.loop&&!a.paused&&a.src.endsWith('/skyward.mp3')&&a.currentTime>0)&&airTracks.filter(a=>a.loop&&!a.paused).length===1)
    await click(p,'pilot')
    await click(p,'pause')
    await shot(p,'paused')
    await reviewLog(p,'sky')
    await click(p,'resume')
    const area=await p.locator('.sky-shell canvas').boundingBox()
    await p.mouse.move(area.x+130,area.y+area.height*.7)
    await p.mouse.down();await p.mouse.move(area.x+200,area.y+area.height*.61,{steps:4});await p.mouse.up()
    await p.waitForFunction(()=>document.querySelector('.sky-assist')?.getAttribute('aria-pressed')==='false')
    await p.keyboard.press('Escape')
    await air(p,'resume').waitFor()
    await click(p,'back')
    assert.equal((await read(p)).sky.medals[i*12],0)
    if(i===0)await p.waitForFunction(()=>airTracks.some(a=>a.loop&&!a.paused&&a.src.endsWith('/town.mp3')&&a.currentTime>0)&&airTracks.filter(a=>a.loop&&!a.paused).length===1)
    await tap(p,'skyStart')
    await click(p,'resume');await click(p,'pilot')
    await shot(p,'patrol',6400)
    await p.locator('.sky-banner.is-boss').waitFor({timeout:28000})
    await shot(p,'boss',3000)
    await air(p,'retry').waitFor({timeout:38000})
    await shot(p,'done',870)
    await reviewLog(p,'sky',true)
    const w=await read(p)
    assert.ok(w.sky.medals[i*12]&1)
    assert.ok(w.bond.xp[i]>=6)
    assert.equal(w.dragon,0)
    assert.equal(w.sky.preferred,i)
    decodeSave(JSON.stringify(w))
    await click(p,'next')
    await air(p,'resume').waitFor()
    assert.match(await p.locator('.sky-log').innerText(),new RegExp(ROUTES[i*12+1].name))
    await click(p,'back')
    assert.deepEqual((await read(p)).sky,w.sky)
    if(i===2){
      // 在下一次刷新最早阶段模拟两份站点存储同时失效，历史项应独立恢复进度。
      await p.addInitScript(key=>{
        if(performance.getEntriesByType('navigation')[0]?.type!=='reload')return
        localStorage.removeItem(key);localStorage.removeItem(key+'.backup')
        sessionStorage.removeItem(key)
      },SAVE_KEY)
    }
    await p.reload()
    await p.locator('.forge-btn').waitFor()
    assert.deepEqual((await read(p)).sky,w.sky)
    await tap(p,'open:heroes','open:dragon','open:sky','tab:'+i)
    await shot(p,'return')
    await p.close()
  }
})
