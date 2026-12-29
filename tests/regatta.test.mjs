import test from 'node:test'
import assert from 'node:assert/strict'
import {Realm} from '../server/realm.mjs'
import {personalOrder,bestRelay,parts} from '../src/race/relay.js'
import {Race,course,centerAt,gradeOf} from '../src/race/course.js'
import {exportRun,openRun} from '../src/race/replay.js'
import {publicSquad} from '../src/social/link.js'
import {createWorld,DAY} from '../src/world.js'

function wind(t){
  let at=Date.parse('2027-01-31T15:59:45Z'),serial=0
  const realm=new Realm({now:()=>at})
  t.after(()=>realm.close())
  function actor(name){
    const {token}=realm.session({squad:publicSquad({...createWorld(at),name})})
    const state=()=>realm.authenticated(token).state
    const cmd=(type,args={},rid='session-'+(++serial))=>realm.authenticated(token,{type,...args,rid})
    const post=(f,rid,data={})=>cmd('windPost',{week:state().regatta.week,guildId:state().me.guildId,code:exportRun(f),...data},rid)
    return {state,cmd,post}
  }
  return {actor,advance:ms=>at+=ms}
}
function drive(week,pilot=0,boost=1,delay=0){
  const f=new Race(course(3,week),pilot)
  while(!f.finished)f.step(f.gate?centerAt(f.gate,f.tick,f.x):0,!!boost&&f.tick>=delay)
  return f
}
test('同服周赛从操作重演，拒绝无效和错周行程，成绩由服务端核对',t=>{
  const {actor}=wind(t)
  const a=actor('焰翼'),b=actor('青芽'),week=a.state().regatta.week
  const f=drive(week),slower=drive(week,2,0)
  assert.equal(gradeOf(f),3)
  assert.deepEqual(parts(f).reduce((v,n)=>v+n,0),f.tick)
  const response=a.post(f,'wind-001',{tick:1,perfect:999})
  const row=response.state.regatta.rows[0]
  assert.ok(!Object.hasOwn(row,'course_code'))
  assert.equal(row.tick,f.tick);assert.equal(row.perfect,f.perfect)
  assert.equal(a.post(f,'wind-001',{tick:1,perfect:999}).repeated,true)
  assert.throws(()=>a.post(slower,'wind-001'),/操作号/)
  assert.ok(!a.post(slower).result.record)
  assert.equal(a.state().regatta.rows[0].tick,f.tick)
  b.post(slower)
  const {result}=b.cmd('windReplay',{id:row.id,week,watch:true})
  assert.equal(result.watch,true)
  assert.deepEqual(openRun(result.code).splits,f.splits)
  assert.throws(()=>a.post(drive(week-1)),/本周/)
  assert.throws(()=>a.post(f,undefined,{week:week+1}),/换线/)
  assert.throws(()=>a.post(f,undefined,{guildId:90}),/公会/)
  assert.throws(()=>b.post(f,undefined,{code:'FW1.broken'}),/飞行码/)
  const miss=new Race(course(3,week),0)
  while(!miss.finished)miss.step(-62)
  assert.throws(()=>a.post(miss),/铜章/)
  assert.equal(a.state().regatta.count,2)
})
test('三人接力从整队各棒最优记录排阵，穷举对照不重复，少一人不成队',()=>{
  for(let count=1;count<25;count++){
    const members=Array.from({length:count},(_,id)=>({id,tick:10,at:id,perfect:id%4,passed:17,legs:[101+(id*91)%47,100+(id*7)%19,107+(id*3)%11]}))
    const result=bestRelay(members)
    const sorted=members.sort(personalOrder)
    if(count<3){assert.equal(result,null);continue}
    let min=Infinity
    for(const a of sorted)for(const b of sorted)for(const c of sorted){
      if(new Set([a,b,c]).size<3)continue
      min=Math.min(min,a.legs[0]+b.legs[1]+c.legs[2])
    }
    assert.equal(new Set(result.legs.map(l=>l.id)).size,3)
    assert.equal(result.tick,min)
  }
})
test('举办周赛、中途加入、退出、换会、回归、跨月结算和次周录影清理',t=>{
  const {actor,advance}=wind(t),a=actor('队长'),b=actor('先锋'),c=actor('游侠'),d=actor('冰霜')
  const w=a.state().regatta.week
  const guildId=a.cmd('create',{name:'晨曦船队'}).state.guild.id
  const other=d.cmd('create',{name:'云顶'}).state.guild.id
  b.cmd('join',{guildId})
  a.post(drive(w,0))
  b.post(drive(w,1,1,900))
  c.post(drive(w,2,0))
  c.cmd('join',{guildId})
  assert.equal(a.state().regatta.teams.length,0)
  assert.equal(c.post(drive(w,2,0)).result.enlist,true)
  const board=a.state().regatta
  assert.equal(board.members.length,3)
  assert.equal(board.teams[0].name,'晨曦船队')
  assert.equal(board.teams[0].legs.length,3)
  c.cmd('leave')
  assert.equal(a.state().regatta.teams.length,0)
  c.cmd('join',{guildId:other})
  c.post(drive(w,2))
  assert.deepEqual(c.state().regatta.members,[])
  c.cmd('leave');c.cmd('join',{guildId})
  assert.equal(a.state().regatta.teams.length,1)
  advance(15001)
  const res=a.state()
  assert.deepEqual(res.regatta.rows,[])
  assert.equal(res.regatta.week,w+1)
  assert.equal(res.regatta.last.count,3)
  assert.equal(res.regatta.last.teams.length,1)
  assert.throws(()=>a.cmd('windReplay',{id:res.me.id,week:w}),/换线/)
  for(const u of [a,b,c,d]){
    const mails=u.state().mail.filter(x=>x.title==='追风赛完赛信')
    assert.equal(mails.length,u===d?0:1)
    if(u!==d)assert.equal(mails[0].items.book,6)
  }
  advance(15*DAY)
  assert.equal(a.state().regatta.last,null)
  assert.equal(a.state().mail.filter(x=>x.title==='追风赛完赛信').length,1)
})
test('较慢全程可以改善局部，已有个人最佳和更快分段均不会被覆盖',t=>{
  const {actor}=wind(t),a=actor('追风')
  const w=a.state().regatta.week
  const one=drive(w,0,1,441),two=drive(w,1,1,546),three=drive(w,2,1,0)
  const data=[one,two,three].sort((a,b)=>a.tick-b.tick)
  for(const d of data)a.post(d)
  const res=a.state().regatta.rows[0]
  assert.equal(res.tick,data[0].tick)
  assert.deepEqual(res.legs,[0,1,2].map(k=>Math.min(...data.map(f=>parts(f)[k]))))
})
