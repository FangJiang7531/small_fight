import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {setTimeout as defer} from 'node:timers/promises'
import {createGameServer} from '../server.mjs'
import {createWorld} from '../src/world.js'
import {createLink,publicSquad} from '../src/social/link.js'
import {Realm} from '../server/realm.mjs'
import {snapshot} from '../server/backup.mjs'
import {restore} from '../deploy/restore.mjs'
import {mkdtemp,rm,readdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createReadStream} from 'node:fs'
import {Readable} from 'node:stream'

function memoryStore(){
  const map=new Map()
  return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
}
async function settle(link){
  for(let i=0;i<250&&link.busy;i++)await defer(10)
  assert.equal(link.busy,'')
}
function guest(t,fetcher,storage=memoryStore(),overrides={}){
  const world=createWorld()
  world.name='本机专属';world.avatar=6;world.team=[6,7]
  const link=createLink({getWorld:()=>world,fetcher,storage,canConnect:true,autoGuest:true,maxFailures:4,...overrides})
  t.after(()=>link.stop())
  link.start()
  return {link,world,storage,do:async(type,fields)=>{
    const x=await link.send(type,fields)
    link.acknowledge(x.body.rid)
  }}
}
test('部署版双端自动入服，直至手动同步前不上传本机昵称头像，重启沿用同一身份',async t=>{
  const server=createGameServer({dbPath:':memory:'})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()}))
  const root='http://127.0.0.1:'+server.address().port
  const requests=[]
  const fetcher=(path,options)=>{
    requests.push({path,data:options.body?JSON.parse(options.body):null})
    return fetch(root+path,options)
  }
  const a=guest(t,fetcher),b=guest(t,fetcher)
  await Promise.all([settle(a.link),settle(b.link)])
  assert.ok(a.link.online&&b.link.online)
  const id=a.link.state.me.id
  assert.notEqual(id,b.link.state.me.id)
  assert.equal(a.link.state.me.realm,b.link.state.me.realm)
  const initial=a.link.state.me.squad
  assert.match(initial.name,/^旅人[a-f0-9]{6}$/)
  assert.deepEqual(initial.team,[0])
  assert.equal(initial.avatar,0)
  await a.do('create',{name:'开服测试队'})
  await b.do('join',{guildId:a.link.state.guild.id})
  await a.do('register',{squad:publicSquad(a.world)})
  assert.equal(a.link.state.guild.members.length,2)
  assert.deepEqual(a.link.state.me.squad.team,[6,7])
  assert.equal(a.link.state.me.squad.avatar,0)
  assert.ok(!JSON.stringify(requests).includes(a.world.name))
  await a.do('profile',{squad:publicSquad(a.world)})
  assert.equal(a.link.state.me.name,a.world.name)
  assert.equal(a.link.state.me.avatar,6)
  a.link.stop()
  const after=guest(t,fetcher,a.storage)
  await settle(after.link)
  assert.equal(after.link.state.me.id,id)
  assert.equal(after.link.state.me.name,a.world.name)
  assert.equal(requests.filter(r=>r.path==='/api/session').length,2)
  assert.equal(requests.at(-1).path,'/api/state')
})

test('离线启动不建号，联网先核对协议，建号回包丢失时不循环发起新会话',async t=>{
  const tasks=new Map()
  let number=0
  const env=Object.assign(new EventTarget(),{
    navigator:{onLine:false},document:Object.assign(new EventTarget(),{hidden:false}),
    setTimeout(fn){tasks.set(++number,fn);return number},clearTimeout(id){tasks.delete(id)}
  })
  const seen=[]
  const {link}=guest(t,async path=>{
    seen.push(path)
    if(seen.length===1)throw Error('暂时断线')
    if(path==='/api/health')return Response.json({ok:true,protocol:1})
    throw Error('模拟回包丢失')
  },memoryStore(),{env})
  assert.equal(link.status,'offline')
  assert.deepEqual(seen,[])
  env.navigator.onLine=true
  env.dispatchEvent(new Event('online'))
  await settle(link)
  assert.equal(tasks.size,1)
  await [...tasks.values()][0]()
  assert.equal(tasks.size,0)
  env.dispatchEvent(new Event('online'))
  env.document.dispatchEvent(new Event('visibilitychange'))
  await settle(link)
  assert.deepEqual(seen,['/api/health','/api/health','/api/session'])
  assert.equal(link.status,'lost')
  assert.doesNotMatch(link.error,/扫码|地址|电脑/)
})

test('开服快照恢复到独立目录，损坏快照无法切服，原服的新增进度继续存在',async t=>{
  const root=await mkdtemp(join(tmpdir(),'harbor-restore-'))
  const source=join(root,'realm.sqlite'),db=new Realm({dbPath:source})
  t.after(async()=>{db.close();await rm(root,{recursive:true,force:true})})
  const squad=publicSquad(createWorld())
  const first=db.session({squad})
  const backup=await snapshot(source,join(root,'backups'))
  db.session({squad})
  const before=await readdir(root)
  await assert.rejects(()=>restore(Readable.from(['坏数据']),root))
  assert.deepEqual(await readdir(root),before)
  const restored=await restore(createReadStream(backup.path),root)
  assert.match(restored.file,/^restored-[A-Za-z0-9]+\/realm\.sqlite$/)
  assert.equal(restored.realm,first.state.me.realm)
  assert.equal(restored.players,1)
  assert.equal(restored.guilds,0)
  const other=new Realm({dbPath:join(root,restored.file)})
  try{
    assert.equal(other.authenticated(first.token).state.me.id,first.state.me.id)
    assert.equal(other.one('SELECT count(*) AS n FROM players').n,1)
    assert.equal(db.one('SELECT count(*) AS n FROM players').n,2)
  }finally{other.close()}
})
