// node tests/arena-view.mjs        真实时钟与固定帧回归，不写入游戏存档
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {existsSync} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const target=resolve('.source/arena-tests')
await mkdir(target,{recursive:true})
const code=`
import {createWorld,lineup} from './src/world.js'
import {mountBattle} from './src/arena-view.js'
import {Battle,resolveBattle} from './src/battle.js'
import {competitive,practice,beginBattle,settle} from './src/modes.js'
const qs=new URLSearchParams(location.search)
const mode=qs.get('mode')||'story',n=Number(qs.get('n')||1),replay=qs.has('replay')
const seed=4459
const s=createWorld()
s.stage=mode==='story'?n-1:Math.max(15,n)
s.tower=n-1
s.settings.lowMotion=qs.has('reduced')
s.settings.speed=Number(qs.get('speed')||1)
s.settings.autoSkill=!qs.has('manual')
if(qs.has('full')){
  s.keep=14;s.heroes.fill(18);s.dragons.fill(15);s.trained.fill(12)
  s.gear=[6,4,2,4];s.army=[6,5,5,3,3,3];s.team=[0,1,2]
}
if(qs.has('team'))s.team=qs.get('team').split(',').map(Number)
if(qs.has('dragon'))s.dragon=Number(qs.get('dragon'))
if(mode==='travel')s.travel={step:0,route:0,seed:32,bless:[1,3]}
const player=mode==='arena'?competitive(lineup(s)):lineup(s)
const opponent=mode==='arena'?competitive(practice(s,2)):null
const opts={opponent,player,seed,source:qs.has('practice')?'practice':'online'}
const b=mode==='raid'&&replay?new Battle({mode,player,n,seed,auto:true}):beginBattle(s,mode,opts)
let ui
const record={events:[],settled:0,saved:0,left:[],messages:[]}
ui=mountBattle({
  state:s,battle:b,replay,chainLeft:Number(qs.get('chain')||0),
  save(){record.saved++},
  sound(key){record.events.push(key)},
  toast(t){record.messages.push(t)},
  leave(kind){record.left.push(kind);ui.destroy()},
  settle(){record.settled++;return settle(s,b)}
})
window.game={b,s,record,ui}
window.expected=()=>resolveBattle({mode,player,opponent,seed,n:b.n,auto:true}).report()
document.addEventListener('keydown',e=>{if(e.key==='Escape')ui.back()})
`
await build({stdin:{contents:code,resolveDir:process.cwd()},target:'chrome100',bundle:true,format:'iife',outfile:join(target,'test.js')})
await writeFile(join(target,'test.html'),`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<base href="../../"><link rel="stylesheet" href="game.css"><link rel="stylesheet" href="battle.css"><link rel="stylesheet" href="frontier.css"><link rel="stylesheet" href="harbor.css"><link rel="stylesheet" href="ceremony.css"></head>
<body><main id="game"><section id="battle"></section></main>
<script src=".source/arena-tests/test.js"></script></body></html>`)
const chrome=process.env.CHROME_PATH||[
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/chromium','/usr/bin/google-chrome'
].find(existsSync)
const browser=await chromium.launch({headless:true,...(chrome?{executablePath:chrome}:{})})
const errors=[]
async function createPage(w,h,mock=false){
  const p=await browser.newPage({viewport:{width:w,height:h},hasTouch:true,isMobile:true,deviceScaleFactor:1,offline:true})
  p.on('pageerror',e=>errors.push(e.stack||String(e)))
  p.on('requestfailed',r=>errors.push(r.url()+' '+r.failure()?.errorText))
  p.setDefaultTimeout(12000)
  let now=Date.parse('2027-01-01T08:00:00Z')
  if(mock){
    await p.clock.install({time:new Date(now)})
    await p.clock.pauseAt(new Date(now+1000))
    now+=1000
  }
  const load=async query=>{
    await p.goto(pathToFileURL(join(target,'test.html')).href+'?'+query)
    if(errors.length)throw Error(errors.join('\n'))
    await p.evaluate(async()=>{await Promise.all(Array.from(document.images,i=>i.decode().catch(()=>{})))})
    await p.waitForTimeout(80)
  }
  const btn=key=>p.locator('[data-battle="'+key+'"]')
  const tap=async key=>{
    if(mock){
      const r=await btn(key).boundingBox()
      assert.ok(r,key+' 不可触控')
      await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)
    }else await btn(key).tap()
  }
  const shot=async name=>{
    if(!mock)await p.waitForTimeout(240)
    await p.evaluate(async()=>{await Promise.all(Array.from(document.images,i=>i.decode().catch(()=>{})))})
    await p.screenshot({path:join(target,name+'.png'),scale:'css',animations:mock?'disabled':'allow'})
  }
  const read=fn=>p.evaluate(fn)
  const tick=async ms=>{
    if(!mock)return p.waitForTimeout(ms)
    await p.clock.runFor(ms);now+=ms
  }
  const check=async label=>{
    const report=await read(()=>{
      const box=document.getElementById('game').getBoundingClientRect()
      const controls=Array.from(document.querySelectorAll('[data-battle]'))
        .filter(e=>!e.closest('[hidden]')&&e.offsetWidth)
        .filter(e=>{
          const r=e.getBoundingClientRect()
          return r.left<box.left-.8||r.right>box.right+.8||r.top<box.top-.8||r.bottom>box.bottom+.8
        }).map(e=>e.dataset.battle)
      return {controls,overflow:document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1}
    })
    assert.equal(report.overflow,false,label+' 页面溢出')
    assert.deepEqual(report.controls,[],label+' 关键操作裁切')
  }
  return {p,load,btn,tap,shot,read,tick,check}
}
const selected=process.argv[2]||'all'
const run=key=>selected==='all'||selected===key
try{
  if(run('live')){
    const {p,load,tap,btn,shot,read,tick,check}=await createPage(390,844)
    await load('mode=story&chain=9')
    await tick(380);await shot('01-start');await check('开场')
    await tap('auto')
    assert.equal(await read(()=>game.b.auto),false)
    const xy=await read(()=>{
      const u=game.b.fronts[1][0]
      if(!u)return [195,235]
      const r=document.querySelector('canvas').getBoundingClientRect()
      return [r.left+u.x*r.width/420,r.top+u.y*r.height/800]
    })
    await p.touchscreen.tap(...xy)
    await tap('pause')
    const before=await read(()=>game.b.frame)
    await tick(320)
    assert.equal(await read(()=>game.b.frame),before)
    await shot('02-paused')
    await tap('askExit');await tap('resume')
    await tap('skill:0')
    await tap('auto')
    await tick(940);await shot('03-live')
    await tap('speed');await tap('speed')
    assert.equal(await read(()=>game.s.settings.speed),3)
    await btn('cancel').waitFor({timeout:15000})
    await shot('04-result')
    await tap('cancel')
    await check('结算')
    await tap('report');await shot('05-report')
    await tap('results');await tap('next')
    const r=await read(()=>game.record)
    assert.equal(r.settled,1);assert.deepEqual(r.left,['next'])
    assert.ok(r.events.includes('hit')&&r.events.includes('win'))
    assert.equal(await read(()=>document.getElementById('battle').childElementCount),0)
    await load('mode=story')
    await p.keyboard.press('Escape');await tap('askExit');await tap('exit')
    assert.deepEqual(await read(()=>game.record.left),['back'])
    assert.equal(await read(()=>game.record.settled),0)
    await p.close()
    console.log('通过：触控、手动技能、暂停撤退、倍速、连战取消、伤害报告和离场清理')
  }
  if(run('scenes')){
    const {p,load,shot,read,tick,tap,check}=await createPage(390,844,true)
    for(const [q,name,ms] of [
      ['mode=story&n=10&full','11-army',1000],['mode=story&n=25&full','12-snow',1850],
      ['mode=raid&full','13-boss',2840],['mode=arena&full','14-arena',820],
      ['mode=rush&full','15-rush',1500],['mode=travel&full','16-travel',2350],
      ['mode=story&n=36&manual','17-manual',1060]
    ]){
      await load(q);await tick(ms);await shot(name);await check(name)
    }
    await load('mode=tower&full&speed=3')
    for(let i=0;i<2;i++){
      await tick(6000)
      assert.equal(await read(()=>game.b.choices.length),3)
      if(!i){await shot('18-bless');await check('祝福')}
      const option=await read(()=>game.b.choices[0])
      await tap('choose:'+option)
    }
    await tick(7200)
    assert.equal(await read(()=>game.record.settled),1)
    assert.equal(await read(()=>game.b.bless.length),2)
    await p.close()
    console.log('通过：战役四种地形、护送、远航、讨伐、高塔祝福')
  }
  if(run('small')){
    const {p,load,shot,read,tick,tap,check}=await createPage(320,568,true)
    await load('mode=story&n=20&full&chain=1&reduced')
    await tick(1240);await shot('21-small');await check('小屏满编')
    await tap('pause');await shot('22-small-pause');await check('小屏暂停')
    await tap('resume');await tap('speed');await tap('speed')
    for(let i=0;i<15;i++){
      await tick(500)
      if(await read(()=>!!document.querySelector('.bv-result')))break
    }
    await shot('23-small-result');await check('小屏奖励')
    assert.equal(await read(()=>game.record.settled),1)
    await tick(4400)
    assert.deepEqual(await read(()=>game.record.left),['auto'])
    await load('mode=story&n=94&speed=3')
    await tick(7500);await shot('24-defeat')
    assert.equal(await read(()=>game.b.won),false)
    await tap('retry');assert.deepEqual(await read(()=>game.record.left),['retry'])
    await p.close()
    console.log('通过：小屏、低动效、连战触发和败退重试')
  }
  if(run('replays')){
    const {p,load,shot,tick,tap,read,check}=await createPage(375,667,true)
    for(const query of ['mode=arena&full','mode=arena&full&replay','mode=raid&full&replay&n=25']){
      await load(query);await tick(720)
      assert.equal(await read(()=>document.querySelectorAll('[data-battle="auto"],[data-battle^="skill:"],[data-battle="ultimate"]').length),0)
      await p.touchscreen.tap(180,200)
      assert.equal(await read(()=>game.b.focus),null)
      await tap('speed');await tap('speed')
      const replay=query.includes('replay')
      await tap('pause');await tap('resume')
      if(query.startsWith('mode=raid'))await shot('31-replay-boss')
      await tick(23600)
      assert.deepEqual(await read(()=>game.b.report()),await read(()=>expected()))
      assert.equal(await read(()=>game.record.settled),replay?0:1)
      assert.equal(await read(()=>!!document.querySelector('[data-battle="retry"]')),false)
      await check('观战结算')
      if(query.startsWith('mode=raid'))await shot('32-replay-results')
      await tap('back');assert.deepEqual(await read(()=>game.record.left),['back'])
    }
    await p.close()
    console.log('通过：同服竞技结算与模拟器一致，竞技和公会讨伐回放只读')
  }
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
