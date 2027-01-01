// 独立的两端同服验收。服务端只使用内存数据库，浏览器只在两个隔离的 Context 里产生测试进度。
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createGameServer} from '../server.mjs'
import {createWorld} from '../src/world.js'
import {SAVE_KEY} from '../src/save.js'

const chrome=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p))
const {outputFiles}=await build({entryPoints:['src/app.js'],bundle:true,format:'iife',write:false,charset:'utf8'})
const server=createGameServer({dbPath:':memory:'})
const dir='qa/social'
await mkdir(dir,{recursive:true})
const errors=[]
const snapshots=[]
const browser=await chromium.launch({headless:true,executablePath:chrome,args:['--no-proxy-server']})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const base='http://127.0.0.1:'+server.address().port
const el=(p,act)=>p.locator('[data-a="'+act+'"]').first()
const wait=(p,act)=>el(p,act).waitFor({state:'visible'})
const tap=async(p,act)=>{
  if(act==='open:arena'&&!await el(p,act).isVisible())await tap(p,'open:adventure')
  await el(p,act).tap()
  await p.waitForTimeout(125)
}
const pick=(p,n)=>tap(p,'tab:'+n)
const home=(p)=>tap(p,'home')
const getWorld=p=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY)
const shoot=async(p,name)=>{
  await p.waitForTimeout(260)
  const bounds=await p.evaluate(()=>{
    const host=document.querySelector('#game').getBoundingClientRect()
    const sheet=document.querySelector('.sheet-main')
    const overflow=[]
    if(sheet&&sheet.scrollWidth>sheet.clientWidth+1)overflow.push('面板横溢 '+sheet.scrollWidth+' / '+sheet.clientWidth)
    for(const el of document.querySelectorAll('.soc button,.soc .portrait,.soc .soc-values')){
      const rect=el.getBoundingClientRect()
      if(rect.width&&(rect.left<host.left-1||rect.right>host.right+1))overflow.push(el.dataset.a||el.className)
    }
    return overflow
  })
  assert.deepEqual(bounds,[],name+' 横向适配异常')
  await p.screenshot({path:dir+'/'+name+'.png',scale:'css'})
  snapshots.push(name)
}
async function player(name,width,height,avatar){
  const state=createWorld()
  state.stage=15;state.name=name;state.avatar=avatar;state.heroes.fill(12);state.team=avatar?[1,2,4]:[0,2,3];state.army=[3,2,2,1,1,0]
  state.settings.speed=3;state.settings.lowMotion=true;state.settings.muted=true
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
  page.setDefaultTimeout(12_000)
  page.on('pageerror',err=>errors.push(name+' '+err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(name+' '+m.text().slice(0,175))})
  if(process.env.SOC_DEBUG){
    page.on('request',r=>console.log('请求',r.url()))
    page.on('response',r=>console.log(r.status(),r.url()))
    page.on('requestfailed',r=>console.error(r.url(),r.failure()))
  }
  await page.route('**/game.js',r=>r.fulfill({status:200,contentType:'application/javascript',body:Buffer.from(outputFiles[0].contents)}))
  await page.addInitScript(([key,data])=>{if(!localStorage.getItem(key))localStorage.setItem(key,data)},[SAVE_KEY,JSON.stringify(state)])
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:35_000})
  await wait(page,'open:guild')
  return page
}
const confirm=async p=>{await wait(p,'response:1');await tap(p,'response:1')}
const connect=async p=>{await tap(p,'open:guild');await tap(p,'social:connect');await wait(p,'social:create')}
const finish=async p=>{
  const btn=p.locator('[data-battle="back"]').first()
  await btn.waitFor({state:'visible',timeout:52000})
  await btn.tap()
  await p.waitForTimeout(300)
}
let a,b
try{
  a=await player('星海近卫',390,844,0);b=await player('弓手莉芙',320,568,1)
  await tap(a,'open:arena')
  await shoot(a,'01-training')
  await tap(a,'social:scout:1')
  assert.equal(await a.locator('.sf-match').count(),1)
  assert.match(await a.locator('.sf-match').innerText(),/采用当前出战阵容/)
  await a.locator('.sf-match [data-inspect^="troop:"]').first().tap()
  await a.locator('#object-info [data-peek-close]').tap()
  await shoot(a,'01a-scout')
  await tap(a,'social:shuffle')
  assert.equal(await a.locator('.sf-match').count(),0)

  await tap(a,'social:practice:0')
  await finish(a)
  assert.equal((await getWorld(a)).today.duels,1)
  await pick(a,2)
  const friendCode=await a.locator('#soc-code').inputValue()
  await shoot(a,'02-friend-code')
  await tap(b,'open:arena');await pick(b,2);await tap(b,'social:read')
  await b.locator('#request-value').fill(friendCode);await confirm(b)
  await shoot(b,'03-friend-small')
  await tap(b,'social:friend');await finish(b)
  assert.equal((await getWorld(b)).arena.history[0].source,'share')
  await home(a);await home(b)
  await tap(a,'open:guild')
  await tap(a,'social:tour:raid')
  assert.match(await a.locator('.sf-tour').innerText(),/首领生命/)
  await shoot(a,'04-server-gate')
  await tap(a,'social:connect');await wait(a,'social:create')
  await tap(a,'social:create')
  await a.locator('#request-value').fill('星帆港湾')
  await confirm(a);await wait(a,'social:sign')
  await shoot(a,'05-guild-home')
  await connect(b)
  await shoot(b,'06-guild-list')
  await tap(b,'social:join:1');await wait(b,'social:sign')
  await shoot(b,'07-small-member')
  await tap(b,'social:facility:vault')
  assert.ok(await el(b,'social:build:vault').isDisabled())
  assert.equal(await b.locator('.sf-works.chosen [data-a]').first().getAttribute('data-a'),'social:build:vault')
  await shoot(b,'07-facility-small')
  await tap(b,'social:supplyDock')
  await el(b,'social:donate').scrollIntoViewIfNeeded()
  await shoot(b,'07-supply-small')
  await tap(b,'social:go:guild:2')
  await wait(b,'social:raid')
  await pick(b,5);await shoot(b,'07a-war-small')
  const fort=b.locator('.soc-fort').nth(1)
  await fort.tap()
  await b.locator('[data-a^="social:attackIsland:"]').first().tap()
  await confirm(b);await finish(b)
  assert.equal((await getWorld(b)).today.duels,1,'争夺据点不计入本机竞技')
  await tap(b,'social:warBoard:1');await shoot(b,'07b-log-small')
  await b.locator('[data-a^="social:replayIsland:"]').first().tap()
  await finish(b);await tap(b,'social:warBoard:2');await shoot(b,'07c-rank-small')
  await pick(a,5);await tap(a,'social:sync');await shoot(a,'07d-war-large')
  await pick(a,0);await pick(b,0)
  await tap(b,'social:sign');await tap(b,'social:donate');await tap(b,'social:donate')
  await tap(a,'social:sign')
  await pick(a,1)
  await shoot(a,'08-guild-build')
  await tap(a,'social:facility:forge')
  assert.match(await a.locator('.sf-works').first().innerText(),/熔炉/)
  await tap(a,'social:build:forge');await confirm(a)
  await pick(a,4)
  await tap(a,'social:membersBy:1')
  assert.match(await a.locator('.sf-member').first().innerText(),/弓手莉芙/)
  await tap(a,'social:membersBy:2')
  await tap(a,'social:membersBy:0')
  await tap(a,'social:member:2');await tap(a,'social:promote:2');await confirm(a)
  await shoot(a,'09-guild-leaders')
  await tap(b,'social:sync');await pick(b,4)
  assert.match(await b.locator('.sheet-main').innerText(),/副会长/)
  await pick(b,0);await tap(b,'social:notices');await tap(b,'social:notice:2')
  await pick(b,2);await shoot(b,'10-raid-small');await tap(b,'social:raid')
  await confirm(b);await finish(b)
  assert.equal((await getWorld(b)).today.raids,0,'公会战回放不重复领取本地首领奖励')
  await pick(b,3);await shoot(b,'11-contribution')
  await tap(b,'social:buy:0');await confirm(b)
  await tap(b,'social:goal:0');await tap(b,'social:go:chat:2')
  await shoot(b,'12-inbox-small')
  await tap(b,'social:mailBy:1')
  const pending=await b.locator('.sf-letter').count()
  assert.ok(pending>0)
  assert.equal(await b.locator('.sf-letter.claimed').count(),0)
  const old=await getWorld(b)
  await tap(b,'social:claimAll');await tap(b,'response:0')
  const received=await getWorld(b)
  assert.equal(received.bag.ticket,old.bag.ticket+1)
  assert.ok(received.receipts.length>=3)
  await tap(b,'social:mailBy:2')
  assert.ok(await b.locator('.sf-letter.claimed').count()>=pending)
  await shoot(b,'12a-claimed')
  await pick(b,1);await tap(b,'social:phrases');await tap(b,'social:chat:guild:0')
  await pick(a,0);await tap(a,'social:go:chat:1');await tap(a,'social:sync')
  assert.match(await a.locator('.sheet-main').innerText(),/弓手莉芙/)
  await shoot(a,'13-guild-chat')
  await pick(a,0);await tap(a,'social:phrases');await tap(a,'social:chat:world:2')
  await pick(b,0);await tap(b,'social:sync')
  assert.match(await b.locator('.sheet-main').innerText(),/星海近卫/)
  await shoot(b,'14-world-small')
  await home(a);await home(b)
  for(const p of [a,b]){await tap(p,'open:arena');await pick(p,1);await tap(p,'social:register');await wait(p,'social:withdraw')}
  await tap(a,'social:sync');await tap(a,'social:inspect:2');await shoot(a,'15-ranking')
  assert.match(await a.locator('.sf-match').innerText(),/同服规则/)
  await tap(a,'social:duel:2');await finish(a)
  assert.equal((await getWorld(a)).arena.history[0].source,'online')
  await tap(b,'social:sync');await pick(b,3);await shoot(b,'16-report-small')
  const beforeReplay=await getWorld(b)
  await tap(b,'social:replay:1');await finish(b)
  assert.deepEqual((await getWorld(b)).arena,beforeReplay.arena)
  await b.reload();await tap(b,'open:guild');await wait(b,'social:sign')
  assert.match(await b.locator('.sheet-main').innerText(),/星帆港湾/)
  await pick(a,1);await tap(a,'social:withdraw');await confirm(a);await wait(a,'social:register')
  await home(a);await tap(a,'open:guild');await pick(a,4);await tap(a,'social:member:2')
  if(!await el(a,'social:transfer:2').isVisible())await tap(a,'social:member:2')
  await tap(a,'social:transfer:2');await confirm(a);await tap(a,'social:leave');await confirm(a)
  await wait(a,'social:create')
  await tap(b,'social:sync');await pick(b,4);await tap(b,'social:dissolve');await confirm(b)
  await wait(b,'social:create')
  assert.deepEqual(errors,[])
  console.log('双端社交测试完成，'+snapshots.length+' 张视口截图，未发现脚本异常、资源加载错误或面板横向溢出。')
}catch(e){
  console.error('已完成',snapshots,'错误',errors)
  for(const [i,p] of [a,b].entries())if(p){
    await p.screenshot({path:dir+'/failed-'+i+'.png'})
    console.error(i, (await p.locator('#game').innerText()).slice(-900))
  }
  throw e
}finally{
  await browser.close()
  await new Promise(ok=>{server.close(ok);server.closeAllConnections()})
}
