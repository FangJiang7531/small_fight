// 运行 npm run build 后执行。全程只使用临时浏览器、内存数据库和 qa/。
import {chromium} from 'playwright'
import {mkdir,readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createGameServer} from '../server.mjs'
import {SAVE_KEY,decodeSave} from '../src/save.js'
import {createWorld} from '../src/world.js'
const dir='qa/mobile'
await mkdir(dir,{recursive:true})
const chrome=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f=>f&&existsSync(f))
const browser=await chromium.launch({headless:true,executablePath:chrome,args:['--no-proxy-server']})
const server=createGameServer({dbPath:':memory:'})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const base='http://127.0.0.1:'+server.address().port+'/'
const faults=[],taken=[]
const wait=ms=>new Promise(done=>setTimeout(done,ms))
const $=(p,a)=>p.locator('[data-a="'+a+'"]:visible').last()
const tap=async(p,a)=>{await $(p,a).tap();await wait(108)}
const bv=async(p,a)=>p.locator('[data-battle="'+a+'"]:visible').first().tap({timeout:26000})
const actions=async(p,...seq)=>{for(const act of seq)await tap(p,act)}
const saved=p=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY)
const screenshot=async(p,name,delay=350)=>{
  await p.waitForTimeout(delay)
  const bad=await p.evaluate(()=>{
    const issues=[]
    const root=document.querySelector('#game').getBoundingClientRect()
    for(const e of document.querySelectorAll('#game,.sheet-main,.dialog-main,.frontier,.sheet-top,.sheet-foot,.tabs,.bv-deck,.bv-actions')){
      if(e.offsetWidth>0&&e.scrollWidth>e.clientWidth+2)issues.push(e.className+' '+e.scrollWidth+'/'+e.clientWidth)
    }
    for(const e of document.querySelectorAll('button:not([hidden]),.frontier .gear-strip,.port')){
      const b=e.getBoundingClientRect()
      if(!b.width||e.closest('[hidden],[inert]'))continue
      if(b.left<root.left-2||b.right>root.right+2)issues.push(e.dataset.a||e.className)
    }
    for(const e of document.images)if(e.complete&&!e.naturalWidth)issues.push(e.src.slice(-44))
    return issues
  })
  await p.screenshot({path:dir+'/'+name+'.png',scale:'css'})
  taken.push(name)
  assert.deepEqual(bad,[],name+' 布局或资源异常 '+bad.join(','))
}
async function openGame(width=390,height=844,seed=null,url=base){
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
  p.setDefaultTimeout(4500)
  p.on('pageerror',e=>faults.push(e.stack.slice(0,350)))
  p.on('response',r=>{if(r.status()>=400)faults.push(r.status()+' '+r.url().slice(0,150))})
  p.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,160))})
  p.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText))faults.push(r.url().slice(0,150))})
  await p.addInitScript(([key,s])=>{
    if(s&&!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(s))
    window.testTracks=[]
    window.Audio=class extends Audio{constructor(...args){super(...args);window.testTracks.push(this)}}
  },[SAVE_KEY,seed])
  await p.goto(url,{waitUntil:'domcontentloaded'})
  await p.locator('.forge-btn').waitFor()
  return p
}
async function newPlayer(){
  const p=await openGame()
  await screenshot(p,'01-home')
  for(let j=0;j<5;j++)await p.locator('.forge-btn').tap()
  await $(p,'claim:mission').waitFor()
  await actions(p,'claim:mission','dismiss')
  let world=await saved(p)
  assert.equal(world.chronicle.armor[0],2)
  assert.equal(world.mission,1)
  assert.equal(world.today.taps,5)
  await actions(p,'open:heroes','hero:1','hire:1','dismiss','home','open:army','fill','home')
  world=await saved(p)
  assert.deepEqual(world.team,[0,1])
  assert.equal(world.army.reduce((n,v)=>n+v,0),10)
  await actions(p,'open:shop','buy:auto','response:1')
  assert.ok((await saved(p)).auto)
  await tap(p,'toggle:auto')
  assert.equal((await saved(p)).auto,false)
  await actions(p,'open:profile','rename')
  await p.locator('#request-value').fill('风铃旅人')
  await tap(p,'response:1')
  await tap(p,'open:settings')
  await p.waitForFunction(()=>window.testTracks.some(a=>a.loop&&!a.paused&&a.currentTime>0))
  await tap(p,'toggle:muted')
  assert.ok(await p.evaluate(()=>testTracks.every(a=>a.paused)))
  await tap(p,'toggle:muted')
  const download=p.waitForEvent('download')
  await tap(p,'export')
  const path=await (await download).path()
  const data=await readFile(path,'utf8')
  assert.equal(decodeSave(data).name,'风铃旅人')
  await p.locator('#save-file').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(data)})
  await tap(p,'response:1')
  await tap(p,'fight:story')
  await bv(p,'speed');await bv(p,'speed')
  await screenshot(p,'02-battle',110)
  for(let i=1;i<=7;i++){
    await p.locator('[data-battle="next"]').waitFor({timeout:21000})
    assert.equal((await saved(p)).stage,i)
    if(i===1){
      await screenshot(p,'03-result')
      assert.match(await p.locator('.bv-result').innerText(),/风印/)
      const rows=await p.locator('.bv-earn .reward-grid>div').evaluateAll(nodes=>nodes.map(el=>el.offsetTop))
      assert.equal(rows.length,7,'包含首通的炉火奖励')
      assert.equal(rows.filter(top=>top===rows[0]).length,4,'七件战利品应按四加三排成两排')
      await p.locator('.bv-earn [data-inspect="firepot"]').tap()
      assert.match(await p.locator('.object-sheet').innerText(),/炉火驿站/)
      await p.locator('[data-peek-close]').tap()
      assert.ok(await p.locator('.bv-result').isVisible())
      await bv(p,'report');await screenshot(p,'04-report')
    }
    await bv(p,i===7?'back':'next')
  }
  assert.equal((await saved(p)).chronicle.marks,9)
  await actions(p,'open:vault','reveal:0:5')
  await screenshot(p,'05-reveal',940)
  await actions(p,'response:1')
  await screenshot(p,'06-atlas')
  await tap(p,'home')
  await actions(p,'open:heroes','open:dispatch','dispatch:0','send:0:1','home')
  await p.reload()
  await p.locator('.forge-btn').waitFor()
  world=await saved(p)
  assert.equal(world.chronicle.marks,4)
  assert.equal(world.chronicle.seen.length,5)
  assert.equal(world.chronicle.dispatch.hero,1)
  assert.equal(world.settings.speed,3)
  await actions(p,'open:adventure')
  await screenshot(p,'07-adventure')
  await actions(p,'home','open:guild')
  await screenshot(p,'08-network')
  await p.close()
}
function veteran(){
  const s=createWorld()
  s.stage=80;s.tower=29;s.keep=27;s.heroes.fill(32);s.team=[7,2,0];s.avatar=7
  s.army=[6,7,5,5,6,6];s.dragons=[14,11,9];s.dragon=1
  s.chronicle.armor=[18,38,41,48,49,67]
  s.chronicle.sigils.fill(1);s.chronicle.sigils[9]=0
  s.chronicle.worn=[0,7,8];s.chronicle.edicts=1;s.chronicle.marks=4
  return s
}
async function tour(){
  for(const [width,height] of [[320,568],[390,844],[430,932]]){
    const p=await openGame(width,height,veteran())
    await actions(p,'open:vault','tab:1')
    await screenshot(p,'09-vault-'+width)
    await tap(p,'reveal:1:1')
    await screenshot(p,'10-star-'+width,1050)
    assert.equal((await saved(p)).chronicle.sigils[9],1)
    await actions(p,'response:1','inspect:9')
    await screenshot(p,'11-art-'+width)
    await tap(p,'inspect:10')
    assert.match(await p.locator('#popup').innerText(),/永昼蔷薇/)
    await actions(p,'response:1','replaceRelic:1:10')
    assert.deepEqual((await saved(p)).chronicle.worn,[0,10,8])
    await actions(p,'home','open:profile','tab:2')
    await screenshot(p,'12-landscapes-'+width)
    await actions(p,'scenery:4','home')
    await p.reload()
    await p.locator('.forge-btn').waitFor()
    assert.match(await p.locator('.vista-img').getAttribute('src'),/starpalace/)
    await screenshot(p,'13-night-'+width)
    for(const a of ['open:kit','open:shop','open:event','open:tasks','open:menu','open:realm','open:army','open:heroes','open:story','open:bag']){
      await tap(p,a)
      await screenshot(p,'14-'+a.split(':')[1]+'-'+width,285)
      await tap(p,'home')
    }
    await p.close()
  }
}
async function portable(){
  for(const file of ['index.html','dist/小小战争.html']){
    const mobile=await openGame(375,667,null,pathToFileURL(resolve(file)).href)
    const id=file==='index.html'?'local':'portable'
    await mobile.locator('.terrain').tap()
    await screenshot(mobile,id)
    await actions(mobile,'open:menu','open:settings','toggle:lowMotion','home')
    await mobile.reload()
    await mobile.waitForSelector('.forge-btn')
    const s=await saved(mobile)
    assert.equal(s.today.taps,1)
    assert.equal(s.settings.lowMotion,true)
    if(id==='portable')assert.deepEqual(await mobile.evaluate(()=>performance.getEntriesByType('resource').filter(x=>x.name.startsWith('file:')).map(x=>x.name)),[])
    for(const [width,height] of [[844,390],[1024,768],[1440,900]]){
      await mobile.setViewportSize({width,height})
      await screenshot(mobile,id+'-'+width)
    }
    await mobile.close()
  }
}
const phases={newPlayer,tour,portable}
try{
  const run=process.argv.slice(2)
  const settled=await Promise.allSettled((run.length?run:Object.keys(phases)).map(k=>phases[k]()))
  for(const r of settled)if(r.status==='rejected')console.error(String(r.reason).slice(0,680),r.reason.stack?.split('\n').filter(t=>t.includes('file:')).slice(0,4))
  assert.deepEqual(faults,[])
  assert.ok(settled.every(r=>r.status==='fulfilled'))
  console.log('移动端、存档、视听、战役、典藏和独立版检查通过，截图 '+taken.length+' 张')
}catch(e){
  console.error(taken.slice(-10),faults.slice(0,5))
  for(const [i,p] of browser.contexts().flatMap(c=>c.pages()).entries()){
    await p.screenshot({path:dir+'/failed-'+i+'.png'})
  }
  throw e
}finally{
  await browser.close()
  await new Promise(ok=>server.close(ok))
}
