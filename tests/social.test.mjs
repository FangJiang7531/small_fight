import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,award} from '../src/world.js'
import {createGameServer} from '../server.mjs'
import {createLink,publicSquad,acceptMail,retryDelay} from '../src/social/link.js'
import {createSocial} from '../src/social.js'
import {decodeSave} from '../src/save.js'
import {beginBattle,competitive} from '../src/modes.js'
import {matchup,rosterTools,works} from '../src/social/field.js'
import {windPage} from '../src/social/regatta.js'

function fakeStore(){
  const local=new Map()
  return {setItem:(key,value)=>local.set(key,value),getItem:key=>local.get(key),removeItem:key=>local.delete(key)}
}
async function setup(t){
  const server=createGameServer({dbPath:':memory:'})
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
  t.after(()=>new Promise(ok=>{server.close(ok);server.closeAllConnections()}))
  const url='http://127.0.0.1:'+server.address().port
  return (path,o)=>fetch(url+path,o)
}
function user(name,fetcher,storage=fakeStore()){
  const world=createWorld()
  world.name=name
  world.stage=12
  const link=createLink({canConnect:true,getWorld:()=>world,storage,fetcher})
  const call=async(type,fields)=>{
    const x=await link.send(type,fields)
    link.acknowledge(x.body.rid)
    return x.result
  }
  return {world,call,link,store:storage}
}
test('同服客户端双人入会、捐献、切磋及回放记录保持一致',async t=>{
  const send=await setup(t)
  const a=user('远航者',send),b=user('守护者',send)
  assert.ok(await a.link.connect())
  assert.ok(await b.link.connect())
  await a.call('create',{name:'云港护卫队'})
  await b.call('join',{guildId:a.link.state.guild.id})
  await a.call('sign')
  await b.call('donate')
  await b.call('donate')
  await a.call('build',{building:'forge'})
  await a.call('promote',{target:b.link.state.me.id})
  await b.link.poll()
  assert.equal(b.link.state.me.role,'officer')
  assert.equal(b.link.state.me.pveBonus,.03)
  assert.equal(b.link.state.guild.treasury,10)
  await b.call('chat',{channel:'guild',index:1})
  await a.link.poll()
  assert.equal(a.link.state.channels.guild[0].name,'守护者')
  await b.call('register',{squad:publicSquad(b.world)})
  await a.call('register',{squad:publicSquad(a.world)})
  const {duel}=await a.call('duel',{squad:publicSquad(a.world),target:b.link.state.me.id})
  const match=beginBattle(a.world,'arena',duel)
  while(match.won===null)match.step()
  assert.equal(match.won,duel.win)
  assert.equal(match.frame,duel.frames)
  const replay=await b.call('replay',{id:duel.id})
  assert.deepEqual(replay.duel,duel)
  assert.equal(b.link.state.me.daily.duels,0)
  assert.equal(a.link.state.me.daily.duels,1)
  assert.equal(a.link.state.me.rating+b.link.state.me.rating,2000)
})
test('丢失领信回包后沿用同一操作号，恢复存档后不会再次到账',async t=>{
  const send=await setup(t)
  let failures=0
  const drop=async(p,o)=>{
    const response=await send(p,o)
    if(p==='/api/action'&&failures++<2){await response.text();throw Error('模拟断线')}
    return response
  }
  const a=user('曙光',drop)
  assert.ok(await a.link.connect())
  await assert.rejects(()=>a.link.send('claimAll'))
  assert.equal(a.link.status,'lost')
  const retryId=a.link.pending.rid
  const r=user('曙光',drop,a.store)
  assert.ok(await r.link.connect())
  assert.equal(r.link.pending.rid,retryId)
  const recovery=await r.link.send('retry',{},true)
  assert.ok(recovery.repeated)
  assert.equal(recovery.body.rid,retryId)
  const ctx={state:()=>r.world,award:(_,items)=>award(r.world,items)}
  const before=r.world.bag.coin
  assert.equal(acceptMail(ctx,r.link.state.me,recovery.result),true)
  assert.equal(r.world.bag.coin,before+360)
  const restored=decodeSave(JSON.stringify(r.world))
  const again={state:()=>restored,award:()=>assert.fail('重复到账')}
  assert.equal(acceptMail(again,r.link.state.me,recovery.result),false)
  r.link.acknowledge(retryId)
  assert.equal(r.link.pending,null)
  await assert.rejects(()=>r.link.send('claimAll'),/没有可领取/)
  assert.equal(r.link.pending,null)
  assert.equal(r.link.status,'online')
})
test('离线单机不联机，训练对手和分享码有完整入口',()=>{
  const world=createWorld();world.stage=9
  const ctx={state:()=>world,page:()=>({key:'arena',tab:0}),refresh:()=>{},save:()=>{},fight:o=>{assert.equal(o.source,'practice')}}
  const social=createSocial(ctx)
  social.start()
  assert.equal(social.bonus(),0)
  const html=social.panel({key:'arena',tab:0}).html
  assert.match(html,/电脑/)
  assert.equal((html.match(/social:practice:/g)||[]).length,3)
  assert.match(social.panel({key:'arena',tab:2}).html,/DW1-/)
  const tour=social.panel({key:'guild',tab:0}).html
  const rank=social.panel({key:'arena',tab:1}).html
  assert.match(tour,/离线试玩/)
  assert.match(tour,/social:go:arena:2/)
  assert.match(rank,/social:go:arena:0/)
  assert.doesNotMatch(tour+rank,/同服地址|手机联机|局域网|电脑|扫码页/)
  assert.match(social.panel({key:'chat',tab:0}).html,/浮岛简报/)
  return social.handle('practice','1').finally(()=>social.stop())
})


function networkEnv(){
  const tasks=new Map()
  let index=0
  const env=Object.assign(new EventTarget(),{
    navigator:{onLine:true},
    document:Object.assign(new EventTarget(),{hidden:false}),
    setTimeout(fn,ms){tasks.set(++index,{fn,ms});return index},
    clearTimeout(id){tasks.delete(id)}
  })
  return {env,tasks,async fire(){
    assert.equal(tasks.size,1)
    const [id,t]=tasks.entries().next().value
    tasks.delete(id)
    await t.fn()
  },window(name){env.dispatchEvent(new Event(name))},
  hide(hidden){env.document.hidden=hidden;env.document.dispatchEvent(new Event('visibilitychange'))}}
}
const tick=()=>new Promise(ok=>setImmediate(ok))
test('抖动保留页面、连续失败退避、断网和挂起停止请求，恢复后只保留一个时钟',async t=>{
  const clock=networkEnv(),world=createWorld()
  const state={me:{id:1,daily:{}},players:[],guilds:[],mail:[],channels:{}}
  let fail=0,attempts=0
  const link=createLink({env:clock.env,canConnect:true,storage:fakeStore(),getWorld:()=>world,fetcher:async p=>{
    if(p==='/api/health')return Response.json({protocol:1,ok:true})
    if(p==='/api/session')return Response.json({token:'test',state})
    attempts++
    if(fail)return new Response('',{status:fail})
    return Response.json({state})
  }})
  t.after(()=>link.stop())
  link.start();link.start()
  assert.equal(clock.tasks.size,0)
  assert.equal(await link.connect(),true)
  assert.equal(clock.tasks.values().next().value.ms,13000)
  fail=503
  await clock.fire()
  assert.ok(link.online&&link.recovering)
  assert.ok(clock.tasks.values().next().value.ms<1700)
  await clock.fire()
  assert.equal(link.status,'lost')
  assert.equal(attempts,2)
  assert.deepEqual([1,2,3,4,5,6,7,8].map(n=>retryDelay(n,()=>.5)),[1500,3000,6000,12000,24000,45000,45000,45000])
  clock.env.navigator.onLine=false
  clock.window('offline')
  assert.equal(link.status,'offline')
  assert.equal(clock.tasks.size,0)
  await link.poll()
  assert.equal(await link.connect(),false)
  assert.equal(attempts,2)
  clock.hide(true);fail=0;clock.env.navigator.onLine=true
  clock.window('online')
  assert.equal(attempts,2)
  clock.hide(false);clock.window('online');await tick()
  assert.ok(link.online&&!link.recovering)
  assert.equal(attempts,3)
  assert.equal(clock.tasks.size,1)
  clock.hide(true)
  assert.equal(clock.tasks.size,0)
  clock.hide(false);await tick()
  assert.equal(attempts,4)
  fail=401;await clock.fire()
  assert.equal(link.status,'expired')
  assert.equal(clock.tasks.size,0)
  clock.window('online');await tick()
  assert.equal(attempts,5)
  link.stop()
  clock.hide(false);clock.window('online')
  assert.equal(clock.tasks.size,0)
})
test('回包截断后只按原操作号核对一次，库存和信件不重复',async t=>{
  const send=await setup(t),ops=[]
  const account=user('星桥',async(p,o)=>{
    const response=await send(p,o)
    if(p!=='/api/action')return response
    ops.push(o.body)
    if(ops.length===1){await response.text();return new Response('{"state":{',{status:200})}
    return response
  })
  assert.ok(await account.link.connect())
  const reply=await account.link.send('claimAll')
  assert.equal(ops.length,2)
  assert.equal(ops[0],ops[1])
  assert.equal(reply.repeated,true)
  assert.equal(account.link.pending.rid,reply.body.rid)
  const ctx={state:()=>account.world,award:(_,items)=>award(account.world,items)}
  assert.equal(acceptMail(ctx,account.link.state.me,reply.result),true)
  const before=JSON.stringify(account.world.bag)
  assert.equal(acceptMail(ctx,account.link.state.me,reply.result),false)
  assert.equal(JSON.stringify(account.world.bag),before)
})
test('操作优先于后台读取，迟到的旧状态无法覆盖操作结果',async t=>{
  const send=await setup(t),world=createWorld()
  let release,old
  const conn=createLink({getWorld:()=>world,canConnect:true,storage:fakeStore(),fetcher:async(p,o)=>{
    if(p!=='/api/state')return send(p,o)
    return new Promise(ok=>{release=ok})
  }})
  assert.ok(await conn.connect())
  const guild=await conn.send('create',{name:'风铃邮社'})
  conn.acknowledge(guild.body.rid)
  old=structuredClone(conn.state)
  const reading=conn.poll()
  const action=await conn.send('sign')
  conn.acknowledge(action.body.rid)
  const updated=structuredClone(conn.state)
  assert.notDeepEqual(updated.me.daily,old.me.daily)
  release(Response.json({state:old}));await reading
  assert.deepEqual(conn.state,updated)
})


test('安卓连续四次失败后停止定时重连，切回前台核对一次，联网后恢复',async t=>{
  const clock=networkEnv(),world=createWorld(),store=fakeStore()
  const state={me:{id:7,daily:{}},players:[],guilds:[],mail:[],channels:{}}
  let fail=false,attempts=0
  const link=createLink({env:clock.env,maxFailures:4,canConnect:true,storage:store,getWorld:()=>world,fetcher:async p=>{
    if(p==='/api/health')return Response.json({protocol:1,ok:true})
    if(p==='/api/session')return Response.json({token:'test',state})
    attempts++
    if(fail)throw Error('地址不通')
    return Response.json({state})
  }})
  t.after(()=>link.stop())
  link.start();await link.connect();fail=true
  for(let i=0;i<4;i++)await clock.fire()
  assert.equal(attempts,4)
  assert.equal(link.status,'paused')
  assert.equal(clock.tasks.size,0)
  assert.match(link.error,/扫码页/)
  clock.hide(true);clock.hide(false);await tick()
  assert.equal(attempts,5)
  assert.equal(clock.tasks.size,0)
  assert.equal(link.status,'paused')
  fail=false
  clock.window('online');await tick()
  assert.equal(attempts,6)
  assert.ok(link.online)
  assert.equal(clock.tasks.size,1)
  assert.equal(clock.tasks.values().next().value.ms,13000)
})

test('对照页只读双方上场编制，空兵种与无龙也可对照',()=>{
  const a=competitive(publicSquad(createWorld()))
  const b=structuredClone(a)
  b.army.fill(0)
  const prior=structuredClone(b)
  const html=matchup(a,b)
  assert.match(html,/我方高/)
  assert.match(html,/无龙 · 0 人/)
  assert.match(html,/data-inspect="troop:0"/)
  assert.match(html,/data-inspect="hero:0"/)
  assert.doesNotMatch(html,/undefined|NaN|Infinity/)
  assert.deepEqual(prior,b)
  assert.match(matchup(a,a),/战力相同/)
})

test('公会成员视图保留原始职务顺序，楼宇选中仅改变展示位置',()=>{
  const people=[{id:1,online:false,weekly:60},{id:3,online:true,weekly:20},{id:5,online:true,weekly:32}]
  const ids=i=>rosterTools(people,i).sorted.map(x=>x.id)
  assert.deepEqual(ids(1),[1,5,3])
  assert.deepEqual(ids(2),[5,3,1])
  assert.deepEqual(ids(0),[1,3,5])
  const buildings=['hall','forge','vault'].map(id=>({id,name:id,level:2,max:10,cost:220,pic:'crown',desc:'建筑'}))
  const html=works({buildings,treasury:110},true,'vault')
  assert.ok(html.indexOf('build:vault')<html.indexOf('build:hall'))
  assert.equal((html.match(/ disabled/g)||[]).length,3)
  assert.deepEqual(buildings.map(b=>b.id),['hall','forge','vault'])
})

test('追风联赛前三席使用名次，榜外本人能查看分段快慢',()=>{
  const row=(id,legs)=>({id,name:'飞手'+id,rank:id,pilot:0,avatar:1,tick:900,passed:22,perfect:15,medal:1,legs})
  const rows=[row(1,[300,300,300]),row(29,[330,270,300])]
  const link={online:true,durable:true,state:{me:{id:29},mail:[],weekEnd:86400000,regatta:{count:35,rows,teams:[]}}}
  const html=windPage(createWorld(),{tab:0},link,{windId:1}).html
  assert.match(html,/social:windSpot:1"/)
  assert.doesNotMatch(html,/social:windSpot:29"/)
  assert.match(html,/我快 0.50 秒/)
  assert.match(html,/我慢 0.50 秒/)
  assert.match(html,/持平/)
})
