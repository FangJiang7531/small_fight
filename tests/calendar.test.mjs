import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,stat} from 'node:fs/promises'
import '../liveops.js'
import {calendar,loadSchedule,activeEvent,ensureEvent,advanceEvent,claimEvent,eventKey,targets,milestones} from '../src/ops.js'
import {createWorld,dayOf,tick,DAY} from '../src/world.js'
import {decodeSave} from '../src/save.js'

const midnight=date=>Date.parse(date+'T00:00:00+08:00')
const byYear=calendar.filter(e=>e.date.startsWith('2027-'))
const first=midnight('2027-01-01')
const last=midnight('2028-01-01')
const dateOf=t=>new Date(t+8*3600_000).toISOString().slice(0,10)

test('排期表与客户端的日期、名称、目标、庆典等级和实际图标一致',async()=>{
  const raw=globalThis.ISLAND_OPS
  assert.equal(calendar.length,raw.calendar.length,'存在校验未通过或重复日期的活动')
  assert.deepEqual(calendar.map(e=>e.date),raw.calendar.map(r=>r[0]),'排期应按生效日排列')
  assert.equal(byYear.length,24)
  const plan=await readFile(new URL('../docs/年度运营计划.md',import.meta.url),'utf8')
  const rows=plan.split(/\r?\n/).filter(line=>/^\| 2027-\d\d-\d\d \|/.test(line))
  assert.equal(rows.length,byYear.length)
  for(const [index,e] of byYear.entries()){
    const [,date,name,target]=rows[index].split('|').map(s=>s.trim())
    assert.equal(date,e.date)
    assert.ok(name.includes(e.name),date+' 庆典名称不匹配')
    assert.equal(name.includes('★'),eventKey(e,2)==='festival',date+' 稀有凭证来源不符')
    assert.equal(target,targets[e.key]+' '+milestones.map(x=>x*e.goal).join(' / '),date+' 各档目标不符')
    assert.ok(e.name.trim()&&e.title.trim()&&e.detail.trim(),date+' 展示文案不完整')
  }
  for(const pic of new Set(calendar.map(e=>e.pic))){
    const file=await stat(new URL('../assets/art/'+pic+'.webp',import.meta.url))
    assert.ok(file.isFile()&&file.size>0,pic+' 活动图标无效')
  }
})

test('北京时间逐日核验全年 365 天，每月只在 1 日和 15 日零点切换',()=>{
  let days=0
  for(let t=first;t<last;t+=DAY){
    const date=dateOf(t),expected=date.slice(0,8)+(Number(date.slice(8))<15?'01':'15')
    const actual=activeEvent(dayOf(t))
    assert.equal(actual.id,expected,date)
    assert.equal(activeEvent(dayOf(t+DAY-1)).id,expected,date)
    assert.equal(actual.start===dayOf(t),date===expected)
    assert.equal(activeEvent(dayOf(t-1)).id!==actual.id,date===expected)
    days++
  }
  assert.equal(days,365)
  const end=activeEvent(dayOf(last-1),byYear)
  assert.equal(end.end,dayOf(last))
  const fallback=activeEvent(dayOf(last),byYear)
  assert.equal(fallback.name,'每周远征')
  assert.equal(fallback.end,dayOf(midnight('2028-01-03')))
  assert.notEqual(activeEvent(fallback.end,byYear).id,fallback.id)
})

test('同一存档逐期跨月，非目标动作、提前领取、读档与重复点击不改变全年预算',()=>{
  let s=createWorld(first)
  const totals={}
  for(const e of byYear){
    const start=midnight(e.date)
    tick(s,start)
    assert.equal(ensureEvent(s).id,e.id)
    assert.deepEqual(s.event,{id:e.id,score:0,claims:[]})
    for(const key of Object.keys(targets))if(key!==e.key)advanceEvent(s,key,5000)
    assert.equal(s.event.score,0)
    advanceEvent(s,e.key,e.goal-1)
    assert.equal(claimEvent(s,0),undefined)
    advanceEvent(s,e.key,1)
    const add=items=>{for(const [k,n] of Object.entries(items))totals[k]=(totals[k]||0)+n}
    add(claimEvent(s,0))
    s=decodeSave(JSON.stringify(s),start)
    assert.equal(claimEvent(s,0),undefined)
    assert.equal(s.event.score,e.goal)
    advanceEvent(s,e.key,2*e.goal)
    add(claimEvent(s,2))
    add(claimEvent(s,1))
    assert.equal(claimEvent(s,2),undefined)
    assert.equal(claimEvent(s,1),undefined)
  }
  assert.deepEqual(totals,{gem:8160,ore:432,ticket:72,star:288,book:240,scale:768,windmark:222,edict:6})
  assert.equal(s.chronicle.marks,222)
  assert.equal(s.chronicle.edicts,6)
  assert.deepEqual(s.badges,byYear.map(e=>e.id))
  assert.equal(s.bag.gem,createWorld(first).bag.gem+8160)
})

test('配置校验保留同日第一条有效记录，长间隔持续至下期，空日历回落周常',()=>{
  const row=['2027-01-01','首期','feather','taps',60,'风向标','手动采集。']
  const wrong=(index,value)=>row.map((v,i)=>i===index?value:v)
  const rows=[wrong(0,'2027-02-15'),wrong(0,'2027-02-29'),wrong(2,'../outside'),
    wrong(3,'unknown'),wrong(4,0),wrong(4,1.2),wrong(4,1000001),wrong(6,'文'.repeat(151)),
    null,[],row,wrong(1,'同日第二条')]
  const parsed=loadSchedule({schema:1,calendar:rows})
  assert.deepEqual(parsed.map(e=>e.date),['2027-01-01','2027-02-15'])
  assert.equal(parsed[0].name,'首期')
  assert.equal(activeEvent(dayOf(midnight('2027-02-14')),parsed).name,'首期')
  for(const raw of [null,{}, {schema:2,calendar:[row]},{schema:1,calendar:[]}]){
    const list=loadSchedule(raw)
    assert.deepEqual(list,[])
    assert.equal(activeEvent(dayOf(first),list).key,'wins')
  }
})
