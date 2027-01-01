// 只从解压出的包加载游戏、存档与服务。临时进程使用内存数据库。
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {mkdir,readdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {once} from 'node:events'

if(!process.argv[2])throw Error('请指定解压目录')
const root=resolve(process.argv[2]),dir='qa/trial'
const local=pathToFileURL(join(root,'开始游戏.html')).href
const {createGameServer}=await import(pathToFileURL(join(root,'联机版/server.mjs')))
const {SAVE_KEY}=await import(pathToFileURL(join(root,'联机版/src/save.js')))
const server=createGameServer({lan:true,dbPath:':memory:'})
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f=>f&&existsSync(f))
const browser=await chromium.launch({headless:true,executablePath,args:['--no-proxy-server']})
const issues=[]
const tap=async(p,...actions)=>{
  for(const act of actions)await p.locator('[data-a="'+act+'"]:visible').last().tap()
}
const shot=async(p,name)=>{await p.waitForTimeout(380);await p.screenshot({path:dir+'/'+name+'.png'})}
const read=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),SAVE_KEY)
const open=async(url,viewport)=>{
  const p=await browser.newPage({viewport,isMobile:true,hasTouch:true,offline:url===local})
  p.setDefaultTimeout(12000)
  p.on('pageerror',e=>issues.push(e.message))
  p.on('requestfailed',r=>{if(!r.url().startsWith('blob:'))issues.push(r.url().slice(0,180))})
  p.on('response',r=>{if(r.status()>=400)issues.push([r.status(),r.url().slice(0,160)])})
  await p.goto(url)
  await p.locator('.forge-btn').waitFor()
  await p.evaluate(()=>document.fonts.ready)
  if(url===local)assert.ok(await p.evaluate(()=>performance.getEntriesByType('resource').every(r=>! /^(https?|file):/.test(r.name))))
  return p
}
async function first(url,kind){
  const p=await open(url,{width:390,height:844})
  await shot(p,kind+'-开始')
  for(let j=0;j<5;j++)await p.locator('.forge-btn').tap()
  await tap(p,'claim:mission','dismiss','open:heroes','hero:1','hire:1','dismiss','home','open:army','fill','home')
  const state=await read(p)
  assert.deepEqual(state.team,[0,1])
  assert.equal(state.army.reduce((a,b)=>a+b,0),10)
  await tap(p,'fight:story')
  for(let k=0;k<2;k++)await p.locator('[data-battle="speed"]').tap()
  await p.locator('[data-battle="next"]').waitFor({timeout:24000})
  await shot(p,kind+'-结算')
  assert.equal((await read(p)).stage,1)
  await p.reload()
  await p.locator('.forge-btn').waitFor()
  assert.equal((await read(p)).stage,1)
  assert.equal((await read(p)).today.taps,5)
  await tap(p,'open:watch','watch:go')
  await p.locator('.wn-plane canvas').waitFor()
  await shot(p,kind+'-逐风巡夜')
  await p.locator('[data-wn=pause]').tap()
  await p.locator('[data-wn=shelter]').tap()
  assert.equal((await read(p)).watch.active.id,0)
  await tap(p,'home')
  const download=p.waitForEvent('download')
  await tap(p,'open:menu','open:settings','export')
  const backup=await (await download).path()
  assert.ok(backup)
  await p.locator('#save-file').setInputFiles(backup)
  await tap(p,'response:1')
  assert.equal((await read(p)).stage,1)
  assert.equal((await read(p)).watch.active.id,0)
  await p.close()
  console.log(kind+' 开局、采集、招募、补兵、战斗结算、刷新、巡夜断点与导出读取通过')
}
async function sample(n){
  const files=await readdir(join(root,'体验存档'))
  const file=files.find(x=>x.startsWith(String(n).padStart(3,'0')))
  const p=await open(local,{width:320,height:568})
  await tap(p,'open:menu','open:settings')
  await p.locator('#save-file').setInputFiles(join(root,'体验存档',file))
  await tap(p,'response:1')
  assert.equal((await read(p)).stage,n)
  if(n===42){
    await tap(p,'open:adventure','open:sky','skyStart')
    await p.locator('[data-air="resume"]').tap()
    await p.waitForTimeout(1950)
    await shot(p,'巡空')
    await p.locator('[data-air="pause"]').tap()
    await p.locator('[data-air="back"]').tap()
  }else{
    await tap(p,'open:kit:0:0','tab:2')
    assert.match(await p.locator('.seal-head').innerText(),/天穹星阵/)
    await tap(p,'home','fight:story')
    await p.locator('.bv-casts b').filter({hasText:'天穹星阵'}).waitFor()
    await shot(p,'军印')
    await p.locator('[data-battle="speed"]').tap()
    await p.locator('[data-battle="speed"]').tap()
    await p.locator('[data-battle="next"]').waitFor({timeout:31000})
    assert.equal((await read(p)).stage,n+1)
  }
  await p.close()
  console.log(file+' 独立导入与实战通过')
}
try{
  await mkdir(dir,{recursive:true})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port+'/'
  assert.equal((await fetch(base+'phone')).status,200)
  assert.equal((await fetch(base+'api/health')).status,200)
  const runs=await Promise.allSettled([first(local,'离线'),first(base,'联机'),sample(42),sample(180)])
  for(const r of runs)if(r.status==='rejected')console.log(r.reason)
  assert.deepEqual(issues,[])
  assert.ok(runs.every(r=>r.status==='fulfilled'))
  console.log('解压独立验收通过，扫码页、离线、联机、双档均无资源或脚本异常')
}finally{
  await browser.close()
  server.closeAllConnections();server.close()
}
