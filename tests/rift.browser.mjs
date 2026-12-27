// node tests/rift.browser.mjs。内存构建、临时浏览器和内存 SQLite，绝不覆盖现有 game.js 或玩家存档。
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {existsSync} from 'node:fs'
import {mkdir} from 'node:fs/promises'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {createGameServer} from '../server.mjs'
import {SAVE_KEY,decodeSave} from '../src/save.js'
import {createWorld} from '../src/world.js'
import {GATES,showCore} from '../src/rifts.js'
import {FIELD} from '../src/battle.js'

const dir='qa/rifts'
const today=Date.parse('2027-01-28T04:00:00+08:00')
const chrome=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(f=>f&&existsSync(f))
const {outputFiles}=await build({entryPoints:['src/app.js'],write:false,format:'iife',bundle:true,charset:'utf8',target:'chrome100'})
await mkdir(dir,{recursive:true})
const b=await chromium.launch({headless:true,executablePath:chrome,args:['--no-proxy-server']})
const server=createGameServer({dbPath:':memory:'})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const base='http://127.0.0.1:'+server.address().port
const errors=[],shots=[]

function veteran(){
  const s=createWorld(today)
  s.stage=240;s.keep=105;s.heroes.fill(448);s.dragons.fill(200);s.team=[7,2,0]
  s.army=[6,6,6,6,6,6];s.trained.fill(140);s.stars.fill(7);s.gear.fill(120)
  s.settings.speed=3;s.settings.muted=true
  s.rift.pacts.fill(15)
  return s
}

async function open(width,height,s){
  const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
  p.setDefaultTimeout(8000)
  p.on('pageerror',err=>errors.push(err.stack||String(err)))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
  await p.clock.install({time:new Date(today)})
  await p.clock.pauseAt(new Date(today+1000))
  await p.route('**/game.js',r=>r.fulfill({status:200,contentType:'application/javascript',body:Buffer.from(outputFiles[0].contents)}))
  await p.addInitScript(([key,seed])=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(seed))
  },[SAVE_KEY,s])
  await p.goto(base,{waitUntil:'domcontentloaded'})
  await p.locator('.forge-btn').waitFor()
  const tick=ms=>p.clock.runFor(ms)
  const sel=key=>'[data-a="'+key+'"]:visible'
  const click=async(selector,ms=210)=>{
    const el=p.locator(selector).last()
    await el.waitFor()
    assert.ok(await el.isEnabled(),selector+' 不可操作')
    await el.evaluate(node=>node.scrollIntoView({block:'center',inline:'center',behavior:'instant'}))
    const r=await el.boundingBox()
    assert.ok(r&&r.x>=-1&&r.x+r.width<=width+1,selector+' 触控区域不可见')
    await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)
    await tick(ms)
  }
  const tap=key=>click(sel(key))
  const route=async(...seq)=>{for(const act of seq)await tap(act)}
  const state=async()=>decodeSave(await p.evaluate(key=>localStorage.getItem(key),SAVE_KEY),today+120000)
  const shoot=async label=>{
    const name=width+'-'+label
    await p.evaluate(()=>Promise.all([...document.images].map(img=>img.decode().catch(()=>{}))))
    const bad=await p.evaluate(()=>{
      const host=document.querySelector('#game').getBoundingClientRect()
      const bad=[]
      for(const n of document.querySelectorAll('.sheet-main,.sheet-foot,.dialog-main,.bv-deck,.bv-actions')){
        if(n.clientWidth&&n.scrollWidth>n.clientWidth+2)bad.push(n.className+' 横溢')
      }
      for(const btn of document.querySelectorAll('button:not([hidden])')){
        if(btn.closest('[hidden],[inert]'))continue
        const r=btn.getBoundingClientRect()
        if(!r.width)continue
        if(r.left<host.left-2||r.right>host.right+2)bad.push(btn.dataset.a||btn.dataset.battle||btn.className)
      }
      for(const i of document.images)if(i.complete&&!i.naturalWidth)bad.push(i.src)
      return bad
    })
    await p.screenshot({path:dir+'/'+name+'.png',scale:'css',animations:'disabled'})
    shots.push(name)
    assert.deepEqual(bad,[],name+' 资源或宽度异常')
  }
  const coreXY=async(id,wave,tag)=>{
    const sample={portal:{id},wave,clock:0}
    showCore(sample)
    return p.evaluate(({core,tag,field})=>{
      const rect=selector=>document.querySelector(selector).getBoundingClientRect()
      const canvas=rect('.bv-canvas'),header=rect('.bv-top'),deck=rect('.bv-deck')
      const factor=field.w/canvas.width
      const scale=Math.max(.79,Math.min(1.04,canvas.height*factor/790))
      const top=header.bottom+59*scale/factor,bot=deck.top-15*scale/factor
      return [canvas.left+core.x/factor,top+(core.y-field.top)*(bot-top)/(field.bottom-field.top)+(tag?46/factor:0)]
    },{core:sample.core,tag,field:FIELD})
  }
  const play=async(id,draw=true)=>{
    await route('riftSelect:'+id)
    if(draw)await shoot('gate-'+id)
    await click(sel('gateFight:'+id),0)
    await p.locator('.bv-stage').waitFor()
    await p.evaluate(()=>Promise.all([...document.images].map(img=>img.decode().catch(()=>{}))))
    await p.waitForTimeout(120)
    for(let wave=1;wave<=2;wave++){
      let found=false
      for(let retry=0;retry<80;retry++){
        await tick(55)
        const waveText=await p.locator('.bv-wave').innerText()
        if(waveText.includes('第 '+wave+' /')&&(await p.locator('.bv-hint').innerText()).includes('点亮')&&
          /点击发光星核|清场成功/.test(await p.locator('.bv-hint').innerText())){found=true;break}
      }
      assert.ok(found,'第 '+wave+' 波没有出现可触控的星核')
      await tick(695)
      if(draw&&wave===1)await shoot('core-'+id)
      await p.touchscreen.tap(...await coreXY(id,wave,wave===2))
      await tick(65)
      const hint=await p.locator('.bv-hint').innerText()
      assert.match(hint,wave===1?/已点亮 1 \/ 2/:/双核达成/)
    }
    for(let n=0;n<100&&!await p.locator('.bv-result').isVisible();n++)await tick(240)
    const result=await p.locator('.bv-result').innerText()
    assert.match(result,/获得 8 星/)
    const [kills,total]=(await p.locator('.bv-kills').innerText()).match(/\d+/g)
    assert.equal(kills,total)
    if(draw)await shoot('score-'+id)
    await click('[data-battle="report"]')
    await click('[data-battle="back"]')
    assert.equal((await state()).rift.best[id],8)
  }
  return {p,sel,tap,route,tick,state,shoot,play}
}

try{
  const s=veteran()
  s.stage=45
  s.rift.pacts.fill(0)
  const early=await open(320,568,s)
  await early.route('open:adventure','open:rift')
  assert.equal(await early.p.locator(early.sel('riftSelect:1')).isDisabled(),true)
  assert.equal(await early.p.locator(early.sel('pact:0:1')).isDisabled(),true)
  await early.tap('pact:0:0')
  assert.equal((await early.state()).rift.pacts[0],1)
  await early.shoot('early')
  await early.tap('tab:1')
  assert.equal(await early.p.locator(early.sel('stars:0:1')).isDisabled(),true)
  await early.shoot('sky-locked')
  await early.p.close()

  for(const [w,h] of [[320,568],[390,844],[430,932]]){
    const s=veteran()
    s.settings.lowMotion=w===320
    const {p,sel,route,tap,state,shoot,play,tick}=await open(w,h,s)
    await route('open:adventure','open:rift')
    for(const [id] of GATES.entries())await play(id)
    const after=await state()
    assert.deepEqual(after.rift.record,[8,8,8])
    assert.equal(after.rift.hits,6)
    assert.equal(after.rift.wins,3)
    if(w===390){
      await play(0,false)
      const retry=await state()
      assert.equal(retry.bag.book,after.bag.book)
      assert.equal(retry.glory,after.glory)
    }
    await route('tab:1','stars:0:1','stars:1:1','stars:2:1')
    assert.deepEqual((await state()).rift.stars,[1,1,1])
    await shoot('sky')
    await route('starReset','response:1')
    assert.deepEqual((await state()).rift.stars,[0,0,0])
    await tap('tab:2')
    await tick(2200)
    await shoot('weekly')
    await route('weekly:0','dismiss','riftCrown','dismiss')
    assert.equal((await state()).rift.claims,1)
    assert.equal((await state()).chronicle.edicts,1)
    await p.reload({waitUntil:'domcontentloaded'})
    await tick(200)
    await route('open:adventure','open:rift','tab:2')
    for(const id of ['weekly:0','weekly:3','riftCrown'])assert.equal(await p.locator(sel(id)).isDisabled(),true)
    assert.deepEqual((await state()).rift.record,[8,8,8])
    await p.close()
  }
  assert.deepEqual(errors,[])
  console.log('星门浏览器验收通过，三种竖屏、三座星门、三倍速点亮与领取，保存 '+shots.length+' 张截图。')
}catch(e){
  for(const [i,p] of b.contexts().flatMap(c=>c.pages()).entries()){
    await p.screenshot({path:dir+'/failed-'+i+'.png',scale:'css'})
    console.error((await p.locator('#game').innerText()).slice(-660))
  }
  console.error('已完成',shots,'脚本或加载错误',errors.slice(0,6))
  throw e
}finally{
  await b.close()
  await new Promise(done=>server.close(done))
}
