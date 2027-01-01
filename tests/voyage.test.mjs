import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,tick,DAY} from '../src/world.js'
import {decodeSave} from '../src/save.js'
import {beginBattle,settle} from '../src/modes.js'
import {simulate,grow} from '../scripts/balance.mjs'
import {SCHOOLS,SEAS,FLEET,ORDERS,previewVoyage,embark,routes,steer,connected,chartRows,choices,
  cargo,holdLoot,validArrival,landing,visitedStop,resonance,schoolId,orderStatus,readVoyage,orderPlan} from '../src/voyage/chart.js'

const ship=(stage=40,trips=3)=>{
  const s=createWorld()
  s.stage=stage;s.tripsDone=trips
  return s
}
const restore=s=>decodeSave(JSON.stringify(s),s.clock)
function run(b){
  assert.ok(b)
  while(b.won===null&&b.frame<3000)b.step()
  assert.notEqual(b.won,null)
  return b
}
test('远航按关卡和返航次数双重解锁，不接受未知海域、飞艇或委托',()=>{
  const s=ship(9,0)
  assert.ok(!embark(s))
  s.stage=10
  for(const a of [[1,0,0],[0,1,0],[0,0,3],[-1,0,0],[0,0,.5]])assert.equal(embark(s,...a),false)
  assert.equal(embark(s),true)
  assert.equal(embark(s),false)
  for(const index of [-1,2,1.2,'0'])assert.equal(steer(s,index),undefined)
  s.travel=null;s.stage=40
  assert.equal(embark(s,1),false)
  s.tripsDone=1
  assert.equal(embark(s,2),false)
  assert.equal(embark(s,1,1,2),true)
  assert.deepEqual(restore(s).travel,s.travel)
  const chart=chartRows(s.travel)
  s.stage=82;tick(s,s.clock+DAY)
  assert.deepEqual(chartRows(restore(s).travel),chart)
  assert.equal(beginBattle(s,'travel').n,37)
})

test('各层均无死路，每张海图的三份委托各有可达路线，并且能靠灯塔跨越风墙',()=>{
  const kinds=new Set()
  let bypass=false
  for(let sea=0;sea<SEAS.length;sea++)for(let seed=0;seed<128;seed++){
    const v={sea,seed},rows=chartRows(v),jobs=[false,false,false]
    assert.equal(rows.length,SEAS[sea].stops)
    assert.equal(rows.at(-1)[0].type,'boss')
    for(const node of rows.flat()){
      kinds.add(node.type)
      if(node.row)assert.ok(rows[node.row-1].some(a=>connected(a,node)))
      if(node.type==='boss')continue
      const choices=rows[node.row+1].filter(b=>connected(node,b))
      assert.ok(choices.length)
      if(node.type==='beacon'){
        assert.equal(choices.length,rows[node.row+1].length)
        bypass||=choices.some(b=>Math.abs(b.x-node.x)>=37)
      }
    }
    function scan(a,schools,boxes,elite){
      if(jobs.every(Boolean))return
      if(a.type==='boss'){
        jobs[0]||=boxes>=ORDERS[0].goal[sea]
        jobs[1]||=elite>=ORDERS[1].goal[sea]
        jobs[2]||=schools.filter(n=>n>=2).length>=ORDERS[2].goal[sea]
        return
      }
      if(a.bless!=null)schools[schoolId(a.bless)]++
      for(const b of rows[a.row+1])if(connected(a,b))scan(b,schools.slice(),boxes+a.cargo,elite+Number(a.type==='elite'))
    }
    for(const a of rows[0])scan(a,[0,0,0],0,0)
    assert.ok(jobs.every(Boolean),'委托不可达，海域 '+sea+'，种子 '+seed)
  }
  assert.equal(kinds.size,6)
  assert.ok(bypass)
})

test('三艘飞艇的怒气、护盾、冷却与载货生效，风脉共鸣作用于本次航行',()=>{
  const battles=FLEET.map((_,i)=>{
    const s=ship()
    embark(s,0,i)
    assert.equal(cargo(s.travel),i===2?3:0)
    return beginBattle(s,'travel',{seed:23})
  })
  const hero=b=>b.fronts[0].find(u=>u.type==='h')
  const [wind,snow,star]=battles
  assert.equal(wind.rage,snow.rage+25)
  assert.equal(hero(snow).barrier,Math.ceil(hero(wind).max*.18))
  assert.equal(hero(star).skillMax,hero(wind).skillMax*.9)
  const s=ship()
  embark(s)
  const v=s.travel
  v.bless=[0,2,5,7,3,4]
  const b=beginBattle(s,'travel',{seed:23})
  const u=hero(b)
  assert.deepEqual(resonance(v),[2,2,2])
  assert.equal(u.atk,Math.round(Math.round(hero(wind).atk*1.28)*1.14))
  assert.equal(u.barrier,Math.ceil(u.max*.25)+Math.ceil(u.max*.18))
  assert.equal(u.skillMax,hero(wind).skillMax*.85)
  const other=beginBattle(s,'story',{seed:23})
  assert.equal(hero(other).atk,hero(wind).atk)
  assert.equal(hero(other).barrier,0)
  assert.equal(orderStatus({...v,order:2}).done,true)
  const id=landing(v,{bless:0}).bless
  assert.equal(id,SCHOOLS[0].skills[2])
  v.bless.push(id)
  assert.deepEqual(landing(v,{bless:0}),{bless:null,extra:2})
})

test('航路建议逐站可达，预测货物、战斗数与最终目标一致，偏航时不虚报可达',()=>{
  const s=ship()
  for(let seed=0;seed<18;seed++)for(let sea=0;sea<3;sea++)for(let order=0;order<3;order++){
    const v={...previewVoyage(s,sea,seed%3,order),seed}
    const before=structuredClone(v),rows=chartRows(v)
    const route=orderPlan(v)
    assert.deepEqual(v,before)
    assert.equal(route.ids.length,rows.length)
    let fights=0
    for(const id of route.ids){
      const node=choices(v,rows).find(n=>n.id===id)
      assert.ok(node)
      if(node.battle)fights++
      if(node.type==='boss')break
      const r=landing(v,node)
      if(r.bless!=null)v.bless.push(r.bless)
      v.trace.push(id);v.step++
    }
    assert.deepEqual(readVoyage(v,s),v)
    assert.equal(cargo(v),route.boxes)
    assert.equal(fights,route.fights)
    assert.ok(orderStatus(v).done)
    assert.equal(orderPlan(v),null)
  }
  // 偏航场景必须有一条能避开所有精英的航迹。每日的边路有时只能进入精英站。
  const v={...previewVoyage(s,0,0,1),seed:0}
  for(let i=0;i<5;i++){
    const n=choices(v).find(n=>n.type!=='elite')
    assert.ok(n)
    const r=landing(v,n)
    if(r.bless!=null)v.bless.push(r.bless)
    v.trace.push(n.id);v.step++
  }
  assert.deepEqual(orderPlan(v),{ids:[],ceiling:0})
  assert.equal(holdLoot(v).book,9)
  // 另一条航迹在第二站靠边后只能打精英，导航必须尊重邻接关系。
  const forced={...previewVoyage(s,0,0,1),seed:1,step:2,trace:[0,3]}
  const exits=choices(forced)
  assert.deepEqual(exits.map(n=>n.type),['elite'])
  assert.equal(orderPlan(forced).ids[0],exits[0].id)
})

test('沿途祝福、航标与跨版本续航严格按记录重建，不接受越级、越路、伪造的祝福',()=>{
  const s=ship()
  embark(s,2,2,1)
  const a=routes(s)[1],first=steer(s,1)
  assert.equal(first.type,'bless')
  const v=restore(s).travel
  assert.deepEqual(v,s.travel)
  assert.equal(visitedStop(v,a).bless,first.bless)
  const forbidden=chartRows(v)[1].find(n=>!choices(v).some(a=>a.id===n.id))
  assert.ok(forbidden)
  for(const patch of [{bless:[]},{trace:[8]},{trace:[a.id,forbidden.id],step:2},{step:8},{route:2},
    {origin:41},{origin:1},{order:3},{oldCount:1},{sea:3},{hull:3},{seed:-1}]){
    assert.throws(()=>readVoyage({...v,...patch},s))
  }
  s.travel={step:2,route:1,seed:111,bless:[5,5]}
  const old=restore(s)
  assert.equal(old.travel.step,2)
  assert.equal(old.travel.order,-1)
  assert.deepEqual(old.travel.bless,[5,5])
  assert.deepEqual(restore(old).travel,old.travel)
  const b=beginBattle(old,'travel')
  assert.equal(b.n,39)
  assert.deepEqual(b.bless,[5,5])
  for(const invalid of [{step:6},{step:1,bless:[0,0]},{step:-1},{bless:[10]}]){
    assert.throws(()=>readVoyage({...s.travel,...invalid},s))
  }
})

test('战败仍停在原地。结束重开后，旧战斗不可推进或重复领取',()=>{
  const s=ship(300,3)
  embark(s,2,0)
  assert.ok(steer(s,0).battle)
  const before=structuredClone(s.travel)
  const b=run(beginBattle(s,'travel'))
  assert.equal(settle(s,b).win,false)
  assert.deepEqual(s.travel,before)
  const stale=run(beginBattle(s,'travel'))
  assert.equal(validArrival(s,stale),true)
  s.travel=null
  assert.equal(embark(s,2,0),true)
  assert.equal(validArrival(s,stale),false)
  const copy=JSON.stringify(s)
  assert.equal(settle(s,stale),undefined)
  assert.equal(JSON.stringify(s),copy)
})

test('按主线自然培养在第 10、20、40 关可通过三海域。途中重载后首领、货舱和委托与预览一致',()=>{
  for(let sea=0;sea<SEAS.length;sea++){
    const area=SEAS[sea]
    let s=simulate(area.stage,true,true)
    grow(s)
    assert.equal(s.stage,area.stage)
    s.tripsDone=area.trips
    const start=previewVoyage(s,sea,sea,1)
    assert.ok(embark(s,sea,sea,1))
    assert.deepEqual(start,s.travel)
    for(let step=0;step<area.stops;step++){
      s=restore(s)
      const v=s.travel,options=routes(s)
      const i=[options.findIndex(x=>x.type==='elite'),options.findIndex(x=>x.blessing&&!x.battle),0].find(n=>n>=0)
      const node=options[i],r=steer(s,i)
      assert.equal(v.step,r.battle?step:step+1)
      if(!r.battle)continue
      s=restore(s)
      const b=run(beginBattle(s,'travel'))
      assert.ok(b.won)
      assert.equal(b.field,['meadow','tundra','ember'][sea])
      const result=settle(s,b)
      assert.equal(settle(s,b),undefined)
      if(node.type!=='boss'){
        assert.equal(s.travel.step,step+1)
        assert.equal(s.travel.trace.at(-1),node.id)
        continue
      }
      assert.equal(b.spec.leader,area.leader)
      assert.equal(b.weather,area.weather)
      assert.ok(orderStatus(v).done)
      assert.match(result.extra,/护航先锋达成/)
      const manifest=holdLoot(v)
      for(const k of ['ore','scale','book','star','ticket'])assert.equal(result.items[k],manifest[k])
      assert.equal(s.travel,null)
      assert.equal(s.tripsDone,area.trips+1)
      assert.equal(restore(s).stats.trips,1)
    }
  }
})
