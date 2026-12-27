// 手机浏览器回归测试共用的真实网页、临时数据库及截图检查。
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {mkdir} from 'node:fs/promises'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {createGameServer} from '../server.mjs'
import {SAVE_KEY,decodeSave} from '../src/save.js'
export const phones=[[320,568],[390,844],[430,932]]
export const control=(p,a)=>p.locator('[data-a="'+a+'"]:visible').last()
export async function tap(p,...actions){
  for(const a of actions){await control(p,a).tap();await p.waitForTimeout(66)}
}
export const read=p=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),SAVE_KEY)
export async function mobile(folder,check){
  const dir='qa/'+folder
  await mkdir(dir,{recursive:true})
  const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f=>f&&existsSync(f))
  const browser=await chromium.launch({headless:true,executablePath,args:['--no-proxy-server']})
  const server=createGameServer({dbPath:':memory:'})
  const failures=[]
  let screenshots=0
  try{
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    const base='http://127.0.0.1:'+server.address().port+'/'
    const open=async([width,height],s,options={})=>{
      const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width,height},deviceScaleFactor:1})
      p.setDefaultTimeout(6500)
      p.on('pageerror',err=>failures.push(err.message))
      p.on('console',msg=>{if(msg.type()==='error'&&!options.allowOffline)failures.push(msg.text().slice(0,140))})
      if(s){
        decodeSave(JSON.stringify(s))
        await p.addInitScript(([key,data])=>{if(!localStorage.getItem(key)&&!sessionStorage.getItem(key)&&performance.getEntriesByType('navigation')[0]?.type!=='reload')localStorage.setItem(key,data)},[SAVE_KEY,JSON.stringify(s)])
      }
      await p.goto(options.file?pathToFileURL(resolve('dist/小小战争.html')).href:base)
      await p.locator('.forge-btn').waitFor()
      await p.evaluate(()=>document.fonts.ready)
      return p
    }
    const shot=async(p,name,wait=270)=>{
      await p.waitForTimeout(wait)
      const bad=await p.evaluate(()=>{
        const issues=[],r=document.querySelector('#game').getBoundingClientRect()
        for(const el of document.querySelectorAll('#game,.sheet,.sheet-main,.dialog,.dialog-main,.sheet-foot,.bv-actions,.tabs,.set-pieces,button')){
          if(!el.offsetWidth||el.closest('[hidden],[inert]'))continue
          const b=el.getBoundingClientRect()
          if((el.tagName!=='BUTTON'&&el.scrollWidth>el.clientWidth+2)||b.left<r.left-3||b.right>r.right+3)issues.push((el.dataset.a||el.className)+' '+el.scrollWidth+'/'+el.clientWidth)
        }
        for(const img of document.images)if(img.complete&&!img.naturalWidth)issues.push(img.src.slice(-48))
        return issues
      })
      await p.screenshot({path:dir+'/'+name+'-'+p.viewportSize().width+'.png',scale:'css'})
      screenshots++
      assert.deepEqual(bad,[],name+' 布局或素材异常')
    }
    await check({open,shot,base})
    assert.deepEqual(failures,[])
    console.log(folder+' 通过 · '+screenshots+' 张手机实测图')
  }finally{
    await browser.close()
    server.closeAllConnections()
    server.close()
  }
}
