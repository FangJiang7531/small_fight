import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {mkdtemp,rm,readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createGameServer} from '../server.mjs'
import {snapshot} from '../server/backup.mjs'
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

test('排位凭证按生涯进攻胜场寄信，重放、刷新、赛季切换和历史过期不重发',async t=>{
  const h=await harness(t)
  const a=await h.create('流星',[6,7,8]),b=await h.create('水滴',[0])
  for(const x of [a,b])await x.do('register',{squad:x.squad})
  for(let i=1;i<=15;i++){
    if(i!==1&&(i-1)%3===0)h.advance(DAY)
    const args={target:b.id,rid:randomUUID(),squad:a.squad}
    const duel=await a.do('duel',args)
    assert.ok(duel.result.duel.win)
    assert.equal((await a.do('duel',args)).state.me.attackWins,i)
    if(i%5===0)await a.do('replay',{id:duel.result.duel.id})
  }
  h.advance(93*DAY)
  const r=await a.state()
  assert.equal(r.me.attackWins,15)
  assert.equal((await b.state()).me.attackWins,0)
  assert.deepEqual(r.mail.filter(m=>m.items.windmark).map(m=>m.items),[{windmark:2,edict:1},{windmark:2},{windmark:2}])
  const rewards=(await a.do('claimAll')).result.items
  assert.equal(rewards.edict,1)
  assert.equal(rewards.windmark,6)
  await a.do('claimAll',{},409)
})
test('HTTP 静态服务隔离非公开文件、缓存与音频按范围读取',async t=>{
  const h=await harness(t)
  assert.deepEqual(await h.api('health'),{ok:true,protocol:1})
  for(const [path,mime] of [['/','text/html'],['/game.css','text/css'],['/sky.css','text/css'],['/liveops.js','text/javascript'],['/assets/art/helm.webp','image/webp']]){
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
test('服务器在线快照、验证与独立回读，不影响运行中的原库',async t=>{
  const folder=await mkdtemp(join(tmpdir(),'small-fight-snapshot-'))
  const file=join(folder,'realm.sqlite')
  const h=await harness(t,{dbPath:file})
  let other
  t.after(async()=>{
    await h.stop()
    await other?.stop()
    await rm(folder,{recursive:true,force:true})
  })
  const a=await h.create('云骑')
  await a.do('create',{name:'晴空'})
  const saved=await snapshot(file,join(folder,'backups'))
  assert.equal(saved.guilds,1)
  assert.equal(saved.players,1)
  await a.do('donate')
  other=await harness(t,{dbPath:saved.path})
  const old=await other.api('state',undefined,a.token)
  assert.equal(old.state.guild.name,'晴空')
  assert.equal(old.state.guild.treasury,0)
  assert.equal((await a.state()).guild.treasury,40)
  const next=await snapshot(file,join(folder,'backups'))
  assert.notEqual(saved.path,next.path)
})
test('多个会话同时加入和送达，容量、建筑与共享资金不会超额',async t=>{
  const h=await harness(t)
  const a=await h.create('银月')
  const initial=await a.do('create',{name:'森林王国'})
  const guildId=initial.state.guild.id
  const candidates=await Promise.all(Array.from({length:12},(_,i)=>h.create('旅人'+i)))
  await Promise.all(candidates.map(x=>x.do('join',{guildId})))
  const late=await h.create('暮雪')
  assert.equal((await late.do('join',{guildId},409)).code,'FULL')
  const delivered=await Promise.all(candidates.map(x=>x.do('donate')))
  assert.deepEqual(delivered.map(r=>r.state.guild.treasury).sort((a,b)=>a-b),Array.from({length:12},(_,i)=>40*i+40))
  const expanded=await a.do('build',{building:'hall'})
  assert.equal(expanded.state.guild.capacity,16)
  assert.equal(expanded.state.guild.treasury,360)
  const joined=await late.do('join',{guildId})
  assert.equal(joined.state.guild.members.length,14)
  assert.equal(joined.state.guild.weekly,300)
  await late.do('goal',{id:0},409)
  await late.do('sign')
  await late.do('goal',{id:0})
})
test('两名成员并发打同一首领，击破邮件与下一层扣血一致',async t=>{
  const h=await harness(t)
  const a=await h.create('星光'),b=await h.create('晓星')
  const initial=await a.do('create',{name:'落星湖'})
  await b.do('join',{guildId:initial.state.guild.id})
  await a.do('sign')
  await b.do('sign')
  const army=[0,0,0,0,18,0]
  const fight=await Promise.all([a,b].map(actor=>actor.do('raid',{squad:{...actor.squad,army}})))
  const reports=fight.map(x=>x.result.raid)
  const final=await a.state()
  const dealt=reports.reduce((total,x)=>total+x.damage,0)
  assert.equal(final.guild.kills,reports.filter(x=>x.killed).length)
  assert.ok(final.guild.kills>=1)
  const full=Array.from({length:final.guild.kills},(_,i)=>130000+i*50000).reduce((x,y)=>x+y,0)
  assert.equal(full+final.guild.boss.max-final.guild.boss.hp,dealt)
  for(const player of [a,b]){
    const report=await player.state()
    assert.equal(report.mail.filter(x=>x.title==='联合讨伐告捷').length,final.guild.kills)
    assert.equal(report.me.daily.raids,1)
  }
})

test('据点并发抢占只允许一次占领，初始守军、换防、跨会换防权限与回放隔离',async t=>{
  const h=await harness(t)
  const a=await h.create('青翎'),b=await h.create('赤羽'),c=await h.create('流云'),d=await h.create('逐风')
  const g=(await a.do('create',{name:'云顶一团'})).state.guild
  await b.do('create',{name:'月下二团'})
  await c.do('create',{name:'中立三团'})
  assert.ok(g.war.islands.every(x=>x.npc&&x.guildId===null&&!x.canDispatch))
  const revision=g.war.islands[0].revision
  const requests=[a,b].map(x=>({rid:randomUUID(),id:0,squad:x.squad,revision,win:true}))
  const pair=await Promise.allSettled([a,b].map((x,i)=>x.do('attackIsland',requests[i])))
  assert.equal(pair.filter(x=>x.status==='fulfilled').length,1)
  const i=pair.findIndex(x=>x.status==='fulfilled'),winner=[a,b][i],other=[b,a][i]
  const state=await winner.state(),w=state.guild.war
  assert.equal(w.score,10)
  assert.equal(w.attacks,1)
  assert.equal(w.islands[0].defenderId,winner.id)
  assert.equal(w.islands[0].revision,revision+1)
  assert.equal(w.reports.length,1)
  assert.equal(w.reports[0].npc,true)
  assert.equal((await other.state()).guild.war.attacks,0)
  assert.equal((await other.do('attackIsland',requests[1-i],409)).code,'STALE')
  const retry=await winner.do('attackIsland',requests[i])
  assert.ok(retry.repeated)
  assert.equal(retry.state.guild.war.attacks,1)
  const id=retry.result.duel.id
  await c.do('replayIsland',{id},404)
  const original=(await winner.do('replayIsland',{id})).result.duel
  assert.equal(resolveBattle(original).won,original.win)
  await d.do('join',{guildId:state.guild.id})
  const change={id:0,squad:d.squad,revision:revision+1}
  await d.do('dispatchIsland',change,403)
  await other.do('dispatchIsland',change,403)
  await winner.do('promote',{target:d.id})
  const after=(await d.do('dispatchIsland',change)).state
  assert.equal(after.guild.war.islands[0].defenderId,d.id)
  assert.equal(after.guild.war.dispatches,1)
  const update={...change,revision:revision+2}
  assert.equal((await d.do('dispatchIsland',update)).state.guild.war.islands[0].canDispatch,false)
  await d.do('dispatchIsland',{...change,revision:revision+3},409)
  await d.do('leave')
  const guard=(await winner.state()).guild.war.islands[0]
  assert.equal(guard.npc,true)
  assert.equal(guard.guildId,state.guild.id)
  const duel=(await other.do('attackIsland',{id:0,revision:guard.revision,squad:other.squad})).result.duel
  assert.equal(duel.win,true)
  assert.equal((await winner.state()).guild.war.reports[0].id,duel.id)
  assert.deepEqual((await winner.do('replayIsland',{id:duel.id})).result.duel,duel)
  assert.equal((await winner.state()).me.rating,1000)
  await other.do('dissolve')
  const neutral=(await winner.state()).guild.war.islands[0]
  assert.equal(neutral.guildId,null)
  assert.ok(neutral.npc)
})

test('真实驻防对抗，换会保留当日进攻次数，零点恢复中立并结算',async t=>{
  const h=await harness(t)
  h.advance(2*DAY)
  const a=await h.create('海潮'),b=await h.create('星火')
  const guild=(await a.do('create',{name:'海潮舰队'})).state.guild
  await b.do('create',{name:'星火骑团'})
  const attack=async (x,status=200)=>{
    const base=(await x.state()).guild.war.islands[0]
    return x.do('attackIsland',{squad:x.squad,id:0,revision:base.revision},status)
  }
  for(let i=0;i<4;i++){
    assert.equal((await attack(a)).result.duel.win,true)
    const battle=await attack(b)
    assert.equal(battle.state.guild.war.reports[0].npc,false)
    assert.equal(battle.result.duel.opponent.name,a.squad.name)
    assert.equal(battle.result.duel.win,true)
  }
  assert.equal((await attack(a,409)).code,'LIMIT')
  await a.do('dissolve')
  await a.do('create',{name:'再度集结'})
  assert.equal((await attack(a,409)).code,'LIMIT')
  const prior=(await b.state()).guild
  assert.equal(prior.war.score,40)
  h.advance(30000)
  const after=await b.state()
  assert.equal(after.guild.war.score,70)
  assert.equal(after.guild.weekly,prior.weekly+30)
  assert.equal(after.guild.war.attacks,0)
  assert.ok(after.guild.war.islands[0].npc)
  assert.equal(after.mail.filter(m=>m.title==='浮岛占领奖励').length,1)
  assert.notEqual(after.guild.id,guild.id)
})

test('停服重启后仍能查看据点、战报与旧回执，周一先计零点分再结榜',async t=>{
  const folder=await mkdtemp(join(tmpdir(),'small-fight-island-'))
  const h=await harness(t,{dbPath:join(folder,'realm.sqlite')})
  t.after(async()=>{await h.stop();await rm(folder,{recursive:true,force:true})})
  const a=await h.create('风歌'),b=await h.create('新伙伴')
  const g=(await a.do('create',{name:'风歌要塞'})).state.guild
  await b.do('join',{guildId:g.id})
  const input={squad:a.squad,id:0,revision:g.war.islands[0].revision,rid:randomUUID()}
  const initial=await a.do('attackIsland',input)
  assert.equal(initial.state.guild.war.end,date+30000)
  await h.stop();await h.start()
  const saved=await a.state()
  assert.equal(saved.me.realm,initial.state.me.realm)
  assert.ok(saved.me.realm>=1e11)
  assert.deepEqual(saved.guild.war,initial.state.guild.war)
  assert.equal((await a.do('attackIsland',input)).repeated,true)
  h.advance(30000)
  const next=await a.state()
  assert.equal(next.guild.war.score,0)
  assert.equal(next.guild.weekly,0)
  assert.ok(next.guild.war.islands[0].npc)
  assert.equal(next.guild.war.attacks,0)
  assert.equal(next.mail.filter(x=>x.title==='浮岛占领奖励').length,1)
  assert.ok(next.mail.find(x=>x.title==='浮岛战周榜').text.includes('40 战分'))
  assert.equal((await b.state()).mail.filter(x=>x.title.includes('浮岛')).length,0)
  await h.stop();await h.start()
  const persisted=await a.state()
  assert.equal(persisted.mail.length,next.mail.length)
  assert.deepEqual((await a.do('replayIsland',{id:initial.result.duel.id})).result.duel,initial.result.duel)
})
