import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {mkdtemp,rm,readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createGameServer} from '../server.mjs'
import {period} from '../server/rules.mjs'
import {resolveBattle} from '../src/battle.js'
import {DAY,sum} from '../src/world.js'

const date=Date.parse('2027-01-31T15:59:30Z') // 北京时间周日 23:59:30
const squad=(name,team=[0,1,2])=>({name,avatar:team[0],team,army:[2,4,0,0,0,0],formation:0,dragon:0})

async function harness(t,options={}){
  let at=date,origin,server
  const ctx={
    advance(delta){at+=delta},
    async start(){
      server=createGameServer({dbPath:':memory:',now:()=>at,seed:()=>20270131,...options})
      server.listen(0,'127.0.0.1')
      await once(server,'listening')
      origin='http://127.0.0.1:'+server.address().port
    },
    async stop(){
      if(!server?.listening)return
      await new Promise((ok,reject)=>server.close(e=>e?reject(e):ok()))
    },
    fetch(path,opts={}){return fetch(origin+path,opts)},
    async api(path,body,token,status=200){
      const post=body!==undefined
      const r=await this.fetch('/api/'+path,{
        method:post?'POST':'GET',
        headers:{'content-type':'application/json',origin,...(token?{authorization:'Bearer '+token}:{})},
        ...(post?{body:JSON.stringify(body)}:{})
      })
      const reply=await r.json()
      assert.equal(r.status,status,path+' '+(body?.type||'')+' '+(reply.error||''))
      assert.equal(r.headers.get('cache-control'),'no-store')
      if(status>=400)assert.ok(reply.code&&reply.error)
      return reply
    },
    async create(name,team){
      const roster=squad(name,team)
      const {token,state}=await this.api('session',{squad:roster})
      assert.equal(state.me.name,name)
      assert.ok(token)
      return {
        id:state.me.id,squad:roster,token,
        state:async()=> (await this.api('state',undefined,token)).state,
        do:(type,extras={},status=200)=>this.api('action',{type,rid:randomUUID(),...extras},token,status)
      }
    }
  }
  await ctx.start()
  t.after(()=>ctx.stop())
  return ctx
}

test('HTTP 静态服务隔离非公开文件、缓存与音频按范围读取',async t=>{
  const h=await harness(t)
  assert.deepEqual(await h.api('health'),{ok:true,protocol:1})
  for(const [path,mime] of [['/','text/html'],['/game.css','text/css'],['/liveops.js','text/javascript'],['/assets/art/helm.webp','image/webp']]){
    const r=await h.fetch(path+'?r=42')
    assert.equal(r.status,200)
    assert.ok(r.headers.get('content-type').startsWith(mime))
    assert.equal(Number(r.headers.get('content-length')),(await r.arrayBuffer()).byteLength)
    const etag=r.headers.get('etag')
    assert.ok(etag)
    assert.equal((await h.fetch(path,{headers:{'if-none-match':etag}})).status,304)
  }
  for(const path of ['/src/world.js','/.local/realm.sqlite','/server.mjs','/server/schema.sql','/assets/x.js','/.git/config','/package.json','/assets/missing.webp']){
    assert.equal((await h.fetch(path)).status,404,path)
  }
  const url='/assets/music/town.mp3'
  const raw=await readFile(new URL('..'+url,import.meta.url))
  const head=await h.fetch(url,{method:'HEAD'})
  assert.equal(head.status,200)
  assert.equal(Number(head.headers.get('content-length')),raw.length)
  assert.equal((await head.arrayBuffer()).byteLength,0)
  for(const [range,start,end] of [['bytes=0-1',0,2],['bytes=-6',raw.length-6,raw.length],['bytes=123-155',123,156]]){
    const r=await h.fetch(url,{headers:{range}})
    assert.equal(r.status,206)
    assert.deepEqual(Buffer.from(await r.arrayBuffer()),raw.subarray(start,end))
    assert.equal(r.headers.get('content-range'),'bytes '+start+'-'+(end-1)+'/'+raw.length)
  }
  assert.equal((await h.fetch(url,{headers:{range:'bytes=20-10'}})).status,416)
})
test('拒绝无效会话、异源、非 JSON、超限请求和不合规阵容',async t=>{
  const h=await harness(t)
  await h.api('state',undefined,undefined,401)
  await h.api('state',undefined,'x'.repeat(43),401)
  await h.api('session',undefined,null,405)
  await h.api('session',{squad:{}},null,400)
  const invalid=[
    {team:[4,4]}, {army:[12,12,13,0,0,0]}, {army:[1.1,1,1,1,1,1]},
    {dragon:50}, {formation:-5}, {name:'@#*'}, {avatar:14}
  ]
  for(const patch of invalid)await h.api('session',{squad:{...squad('错误队'),...patch}},null,400)
  assert.equal((await h.fetch('/api/health',{headers:{origin:'https://other.invalid'}})).status,403)
  assert.equal((await h.fetch('/api/session',{method:'POST',body:'{}'})).status,415)
  assert.equal((await h.fetch('/api/session',{method:'POST',body:'invalid',headers:{'content-type':'application/json'}})).status,400)
  await h.api('session',{extra:'a'.repeat(18000)},null,413)
  const a=await h.create('翡翠')
  await a.do('register',{rid:'bad',squad:a.squad},400)
  assert.equal((await a.state()).me.registered,false)
})
test('三名真实会话的报名、服务器定胜负、双向战报与不可更改的历史回放',async t=>{
  const h=await harness(t)
  const a=await h.create('风铃'),b=await h.create('寒月',[6,7,8]),c=await h.create('小溪')
  assert.notEqual(a.token,b.token)
  assert.equal((await a.state()).online,3)
  await a.do('duel',{target:b.id,squad:a.squad},409)
  for(const x of [a,b])await x.do('register',{squad:x.squad})
  const s=await c.state()
  assert.equal(s.players.length,2)
  assert.ok(!JSON.stringify(s).includes(a.token)&&!JSON.stringify(s).includes('token_hash'))
  await a.do('duel',{target:a.id,squad:a.squad},400)
  await a.do('duel',{target:b.id,squad:{}},400)
  const args={target:b.id,rid:randomUUID(),squad:{...a.squad,name:'冒名',heroes:[999],keep:1000,bonus:99999999},win:true,seed:6,delta:5000}
  const pair=await Promise.all([a.do('duel',args),a.do('duel',args)])
  assert.deepEqual(pair.map(r=>r.repeated).sort(),[false,true])
  const battle=pair[0].result.duel
  assert.deepEqual(battle,pair[1].result.duel)
  assert.equal(battle.player.name,'风铃')
  assert.equal(battle.seed,20270131)
  assert.equal(battle.player.bonus,1)
  assert.equal(sum(battle.player.army),18)
  assert.equal(sum(battle.opponent.army),18)
  const actual=resolveBattle(battle)
  assert.equal(battle.win,actual.won)
  assert.equal(battle.frames,actual.frame)
  const left=await a.state(),right=await b.state()
  assert.equal(left.me.daily.duels,1)
  assert.equal(right.me.daily.duels,0)
  assert.equal(left.me.rating+right.me.rating,2000)
  assert.equal(left.me.rating,1000+battle.delta)
  assert.equal(left.me.wins,right.me.losses)
  assert.equal(left.matches.length,1)
  assert.deepEqual(left.matches,right.matches)
  assert.equal(left.matches[0].win,actual.won)
  await b.do('profile',{squad:squad('改名后',[1,2,3])})
  assert.deepEqual((await b.do('replay',{id:battle.id})).result.duel,battle)
  await c.do('replay',{id:battle.id},404)
  await a.do('duel',{target:b.id,squad:a.squad})
  await a.do('duel',{target:b.id,squad:a.squad})
  assert.equal((await a.do('duel',{target:b.id,squad:a.squad},409)).code,'PAIR_LIMIT')
  await b.do('withdraw')
  assert.equal((await c.state()).players.length,1)
  await a.do('duel',{target:b.id,squad:a.squad},404)
  h.advance(60_100)
  assert.equal((await c.state()).online,1)
})
test('公会创建、权限、公会/世界频道隔离、职位转让与独立解散',async t=>{
  const h=await harness(t)
  const a=await h.create('会长'),b=await h.create('副会长'),c=await h.create('守卫'),d=await h.create('游侠')
  await a.do('create',{name:'*'},400)
  const g=(await a.do('create',{name:'星海旅团'})).state.guild
  assert.equal(g.count,1)
  assert.equal(g.pveBonus,.02)
  await d.do('create',{name:'星海旅团'},409)
  await d.do('create',{name:'冰原军团'})
  for(const x of [b,c])await x.do('join',{guildId:g.id})
  await b.do('join',{guildId:g.id},409)
  await a.do('dissolve',{},409)
  await a.do('leave',{},409)
  await b.do('notice',{index:2},403)
  await c.do('promote',{target:b.id},403)
  await a.do('promote',{target:d.id},404)
  await a.do('promote',{target:b.id})
  await b.do('notice',{index:2})
  await b.do('transfer',{target:c.id},403)
  await b.do('promote',{target:c.id},403)
  await b.do('kick',{target:a.id},404)
  await a.do('chat',{channel:'guild',index:1,text:'客户端不能替换短语'})
  await a.do('chat',{channel:'guild',index:2},429)
  const sc=await c.state()
  assert.equal(sc.guild.notice,sc.notices[2])
  assert.equal(sc.channels.guild[0].text,sc.phrases[1])
  assert.equal((await d.state()).channels.guild.length,0)
  await d.do('chat',{channel:'world',index:3})
  assert.equal((await b.state()).channels.world.length,1)
  await c.do('chat',{channel:'bad',index:2},400)
  await c.do('chat',{channel:'guild',index:99},400)
  await b.do('kick',{target:c.id})
  const state=await c.state()
  assert.equal(state.guild,null)
  assert.equal(state.me.pveBonus,0)
  await c.do('chat',{channel:'guild',index:1},403)
  await a.do('demote',{target:b.id})
  await a.do('transfer',{target:b.id})
  assert.equal((await a.state()).me.role,'officer')
  assert.equal((await b.state()).me.role,'leader')
  await a.do('leave')
  await b.do('dissolve')
  assert.equal((await d.state()).guilds.length,1)
  assert.equal((await c.do('create',{name:'星海旅团'})).state.channels.guild.length,0)
})
test('公会共建、个人交易、周目标与邮件发放恰好结算一次',async t=>{
  const h=await harness(t)
  const a=await h.create('青鸟'),b=await h.create('荧光')
  const g=(await a.do('create',{name:'深蓝'})).state.guild
  await b.do('join',{guildId:g.id})
  await a.do('build',{building:'hall'},409)
  await a.do('buy',{id:0},409)
  await b.do('build',{building:'forge'},403)
  await a.do('sign')
  await a.do('sign',{},409)
  await a.do('goal',{id:0},409)
  await b.do('sign')
  const same={rid:randomUUID()}
  const parallel=await Promise.all([b.do('donate',same),b.do('donate',same)])
  assert.deepEqual(parallel.map(r=>r.repeated).sort(),[false,true])
  assert.equal((await b.do('sign',same,409)).code,'RID_CONFLICT')
  for(let j=0;j<2;j++)await b.do('donate')
  await b.do('donate',{},409)
  const aState=await a.state()
  assert.equal(aState.guild.weekly,115)
  assert.equal(aState.guild.treasury,180)
  await a.do('donate')
  await b.do('goal',{id:0})
  await b.do('goal',{id:0},409)
  assert.equal((await b.state()).me.credit,99)
  const purchase=await b.do('buy',{id:0})
  assert.equal(purchase.state.me.credit,39)
  assert.equal(purchase.state.guild.shop[0].count,1)
  assert.equal(purchase.state.guild.goals[0].claimed,true)
  const before=await a.state()
  await a.do('build',{building:'social'},400)
  assert.equal((await a.state()).guild.treasury,before.guild.treasury)
  await a.do('build',{building:'hall'})
  await a.do('build',{building:'forge'})
  const after=await b.state()
  assert.equal(after.guild.treasury,0)
  assert.equal(after.guild.capacity,16)
  assert.equal(after.me.pveBonus,.035)
  const ticket=after.mail.find(m=>m.title==='公会兑换')
  assert.ok(ticket)
  await a.do('claim',{id:ticket.id},409)
  const claim={rid:randomUUID(),id:ticket.id}
  const reward=await b.do('claim',claim)
  assert.deepEqual(reward.result.items,{ticket:1})
  assert.ok((await b.do('claim',claim)).repeated)
  await b.do('claim',{id:ticket.id},409)
  const rest=await b.do('claimAll')
  assert.deepEqual(rest.result.items,{gem:110,coin:860,feather:2,ore:15})
  assert.equal(rest.result.ids.length,3)
  await b.do('claimAll',{},409)
  await b.do('leave')
  await b.do('join',{guildId:g.id})
  const rejoined=await b.state()
  assert.equal(rejoined.me.weekly,0)
  assert.equal(rejoined.me.credit,39)
  assert.equal(rejoined.me.daily.donations,3)
  assert.equal(rejoined.guild.shop[0].count,1)
  assert.equal(rejoined.guild.goals[0].claimed,true)
})
test('共享讨伐以服务器模拟伤害为准，错误请求回滚，过量伤害不跨层',async t=>{
  const h=await harness(t)
  const a=await h.create('风龙'),b=await h.create('赤龙'),c=await h.create('后勤')
  const g=(await a.do('create',{name:'北风领地'})).state.guild
  await b.do('join',{guildId:g.id});await c.do('join',{guildId:g.id})
  await b.do('sign')
  await a.do('raid',{squad:{bad:1},damage:1e9},400)
  const initial=await a.state()
  assert.equal(initial.me.daily.raids,0)
  assert.equal(initial.guild.treasury,30)
  assert.equal(initial.mail.length,1)
  const one=(await a.do('raid',{squad:a.squad,damage:1e9,seed:10,bonus:20})).result.raid
  assert.ok(one.damage>0&&one.damage<g.boss.max)
  assert.equal((await b.state()).guild.boss.hp,g.boss.hp-one.damage)
  const two=(await b.do('raid',{squad:{...b.squad,army:[0,0,0,0,18,0]}})).result.raid
  assert.ok(two.killed)
  assert.equal(one.damage+two.damage,g.boss.hp)
  assert.equal(two.remaining,0)
  for(const report of [one,two]){
    const rerun=resolveBattle(report)
    assert.equal(rerun.bossDamage,report.rawDamage)
    assert.equal(rerun.frame,report.frames)
    assert.equal(report.seed,20270131)
  }
  const current=await a.state()
  assert.equal(current.guild.boss.level,2)
  assert.equal(current.guild.boss.max,current.guild.boss.hp)
  for(const x of [a,b,c]){
    const count=(await x.state()).mail.filter(m=>m.title==='联合讨伐告捷').length
    assert.equal(count,x===c?0:1)
  }
  await a.do('raid',{squad:a.squad})
  await a.do('raid',{squad:a.squad},409)
})
test('北京时间周月边界、赛季结算、离线重启和持久回执',async t=>{
  const folder=await mkdtemp(join(tmpdir(),'small-fight-http-'))
  const h=await harness(t,{dbPath:join(folder,'world.sqlite')})
  t.after(async()=>{await h.stop();await rm(folder,{recursive:true,force:true})})
  const a=await h.create('首领'),b=await h.create('骑兵')
  const g=(await a.do('create',{name:'钟楼'})).state.guild
  await b.do('join',{guildId:g.id})
  await a.do('sign')
  await a.do('donate')
  await b.do('sign')
  for(const x of [a,b])await x.do('register',{squad:x.squad})
  const args={rid:randomUUID(),target:b.id,squad:a.squad}
  const r=await a.do('duel',args)
  assert.equal(r.state.season,'2027-01')
  assert.equal(r.state.weekEnd,date+30000)
  assert.equal(r.state.seasonEnd,date+30000)
  await h.stop();await h.start()
  assert.deepEqual((await a.do('duel',args)).result,r.result)
  assert.equal((await b.state()).matches.length,1)
  h.advance(29999)
  assert.equal((await a.state()).me.daily.signed,true)
  h.advance(1)
  const next=await b.state()
  assert.equal(next.season,'2027-02')
  assert.equal(next.me.rating,1000)
  assert.equal(next.me.daily.signed,false)
  assert.equal(next.me.wins+next.me.losses,0)
  assert.equal(next.guild.weekly,0)
  assert.equal(next.guild.treasury,100)
  assert.equal(next.me.weekly,0)
  assert.equal(next.mail.filter(m=>m.title==='公会周报').length,1)
  assert.equal(next.mail.filter(m=>m.title==='竞技赛季结算').length,1)
  await a.do('sign')
  const check=await b.state()
  assert.equal(check.mail.length,next.mail.length)
  h.advance(-10_000)
  await h.api('state',undefined,a.token,503)
  h.advance(48*DAY)
  assert.equal((await a.do('duel',args,409)).code,'EXPIRED')
  assert.equal(period(date+30000).weekEnd,date+30000+7*DAY)
})
