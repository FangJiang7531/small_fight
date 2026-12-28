import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {mkdir} from 'node:fs/promises'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createGameServer} from '../server.mjs'
import {phones} from '../server/phone.mjs'
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f=>f&&existsSync(f))
const server=process.argv[2]?null:createGameServer({lan:true,dbPath:':memory:'})
if(server){
  server.listen(0,'0.0.0.0')
  await once(server,'listening')
}
const port=server?server.address().port:Number(process.argv[2])
const base='http://127.0.0.1:'+port
const browser=await chromium.launch({headless:true,executablePath,args:['--no-proxy-server']})
const dir='qa/phone'
try{
  await mkdir(dir,{recursive:true})
  const url=phones(port)[0]?.url
  for(const [width,height] of [[1366,768],[320,568]]){
    const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    const failed=[]
    p.on('pageerror',e=>failed.push(e.message))
    p.on('response',r=>{if(!r.ok())failed.push(r.status())})
    await p.goto(base+'/phone')
    await p.evaluate(()=>document.fonts.ready)
    await p.screenshot({path:dir+'/scan-'+width+'.png',fullPage:true})
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
    assert.equal(await p.locator('a.play').getAttribute('href'),'/')
    if(url){
      await p.locator('.code').first().screenshot({path:dir+'/qr-'+width+'.png'})
      assert.equal(await p.locator('figcaption a').first().getAttribute('href'),url)
    }
    assert.deepEqual(failed,[])
    await p.close()
  }
  if(url){
    const h=await fetch(url+'api/health')
    assert.deepEqual(await h.json(),{ok:true,protocol:1})
    assert.equal((await fetch(url+'phone')).status,404)
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    await p.goto(url)
    await p.locator('.forge-btn').waitFor({timeout:10000})
    await p.locator('.forge-btn').tap()
    await p.waitForTimeout(790)
    await p.screenshot({path:dir+'/phone-game.png'})
    await p.close()
  }
  console.log(url?'本机扫码页、手机地址、分页限制与触摸采集已通过':'未发现局域网，已检查扫码页离线提示')
}finally{
  await browser.close()
  server?.closeAllConnections()
  server?.close()
}
