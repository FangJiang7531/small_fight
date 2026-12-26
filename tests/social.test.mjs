import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,award} from '../src/world.js'
import {createGameServer} from '../server.mjs'
import {createLink,publicSquad,acceptMail} from '../src/social/link.js'
import {createSocial} from '../src/social.js'
import {decodeSave} from '../src/save.js'
import {beginBattle} from '../src/modes.js'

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
  assert.match(social.panel({key:'guild',tab:0}).html,/手机联机/)
  assert.match(social.panel({key:'chat',tab:0}).html,/浮岛简报/)
  return social.handle('practice','1').finally(()=>social.stop())
})
