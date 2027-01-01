import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createWorld} from '../src/world.js'
import {decodeSave} from '../src/save.js'
import {MISSIONS,QUARTERS,DECREES,ROADS,GUNS,STRENGTH,medals,canPlay,progressAt,emblemReward} from '../src/rampart/book.js'
import {Siege,STEP,roster,refund} from '../src/rampart/battle.js'
import {rollup,copyLedger} from '../src/rampart/ledger.js'
import {freshRampart,enterRampart,checkpoint,settleRampart} from '../src/rampart/progress.js'

const restore=s=>decodeSave(JSON.stringify(s))
const game=()=>Object.assign(createWorld(),{stage:75})

// 每项对应一波。数字是塔位，B 后接兵种，U 升二级，P 后接专精方向。
// 使用正常开局军令、击杀和波间补给，全程不修改局内资源、伤害或怪物状态。
const orders=[
  ['0B0 1B1','0U','1U'],
  ['0B0 1B1','0U','1U','0P0'],
  ['0B0 1B1 2B2','3B3','0U','1U'],
  ['0B0 1B1 0U','1U','0P0','2B2','1P0'],
  ['0B2 1B3','2B0 3B1','0U','1U'],
  ['0B2 1B3 2B0','3B1','0U','1U 2U','3U'],
  ['0B2 1B3 2B0','3B1','0U 2U','1U','3U'],
  ['0B2 1B3 1U','2B0','0U 2U','3B1','1P1','0P1'],
  ['0B2 1B3 2B0','3B1 0U','1U','2U 3U','2P0'],
  ['0B2 1B3 2B0 3B1','0U','1U 2U','3U','0P1'],
  ['0B2 1B3 1U 2B0','0U','2U 3B3','3U','1P1','0P1'],
  ['0B2 1B3 1U 2B0','0U 2U','3B1','1P1','0P1','2P1 3U']
]
function playWave(b,spell=false){
  assert.equal(b.waveStart(),true)
  assert.equal(b.waveStart(),false)
  while(b.phase==='running'&&b.elapsed<90){
    if(spell&&b.cast<=0&&b.creeps.length>=4){
      const {x,y}=b.creeps[Math.floor(b.creeps.length/2)]
      assert.equal(b.castMeteor(x,y),true)
      assert.equal(b.castMeteor(x,y),false)
    }
    b.step()
  }
  assert.ok(b.elapsed<90,'单波不能陷入僵局')
}
function run(s,id){
  const m=MISSIONS[id]
  let b=enterRampart(s,id)
  for(const [i,row] of orders[id].entries()){
    assert.equal(b.wave,i)
    for(const [pad,op,x] of row.split(' ')){
      const success=op==='B'?b.build(+pad,+x):b.improve(+pad,op==='U'?-1:+x)
      assert.equal(success,true,m.name+' 第 '+(i+1)+' 波 '+pad+op+(x??''))
    }
    assert.ok(checkpoint(s,b))
    const saved=restore(s)
    assert.deepEqual(saved.rampart.active,b.snapshot())
    b=enterRampart(s,id)
    playWave(b,id>=2)
    assert.equal(b.lives,STRENGTH,m.name+' 第 '+(i+1)+' 波应满耐久')
    if(i<m.waves-1)assert.equal(checkpoint(s,b),true)
  }
  assert.equal(b.won,true)
  const summary=rollup(b.ledger)
  assert.equal(summary.kills,b.kills)
  assert.equal(summary.escaped.length,0)
  assert.equal(b.ledger.length,m.waves)
  assert.ok(summary.sources.every(src=>src.slot>=0||src.kind===4))
  assert.ok(summary.hits<=summary.casts)
  const result=settleRampart(s,b)
  assert.equal(settleRampart(s,b),undefined)
  assert.equal(s.rampart.active,null)
  return result
}

test('云港防线 · 旧版存档平滑迁移，关卡按主线与前哨战果共同解锁',()=>{
  const s=game()
  delete s.rampart
  s.stage=2
  const world=restore(s)
  assert.deepEqual(world.rampart,freshRampart())
  assert.equal(enterRampart(world,0),undefined)
  world.stage=3
  assert.ok(canPlay(world,0))
  assert.ok(!canPlay(world,1))
  assert.equal(enterRampart(world,-1),undefined)
  assert.equal(run(world,0).next,true)
  assert.equal(run(world,1).next,false)
  world.stage=5
  assert.ok(canPlay(world,2))
  assert.equal(enterRampart(world,2).lines.length,2)
  assert.equal(enterRampart(world,1),undefined)
})

test('云港防线 · 三张地图按真实军令逐波通关，集齐 36 星章，重试不重复结算',()=>{
  let s=game()
  const expected={...s.bag},opened=[]
  for(const m of MISSIONS){
    if(m.id===4)s.rampart.doctrine=1
    const outcome=run(s,m.id)
    opened.push(...outcome.opened)
    assert.equal(outcome.earned,7)
    assert.equal(outcome.next,m.id<11)
    for(let i=0;i<3;i++){
      for(const [k,v] of Object.entries(emblemReward(m,i)))expected[k]+=v
    }
    assert.deepEqual(s.bag,expected)
    s=restore(s)
    assert.equal(medals(s.rampart),3*(m.id+1))
  }
  assert.equal(s.rampart.wins,12)
  assert.deepEqual(opened,DECREES.slice(1).map(d=>d[0]))
  assert.equal(run(s,0).earned,0)
  assert.deepEqual(s.bag,expected)
  assert.equal(medals(s.rampart),36)
})

test('云港防线 · 行军与绘制共用曲线，每个塔位都能攻击至少一条路',()=>{
  for(const [zone,roads] of ROADS.entries()){
    const q=QUARTERS[zone]
    assert.notDeepEqual(roads[0].pts[0],roads[1].pts[0])
    assert.deepEqual(roads[0].pts.at(-1),roads[1].pts.at(-1))
    for(const [x,y] of q.pads){
      let nearest=Infinity
      for(const line of roads)for(let d=0;d<line.total;d+=3){
        const point=progressAt(line,d)
        nearest=Math.min(nearest,Math.hypot(point.x-x,point.y-y))
      }
      assert.ok(nearest>=30&&nearest<=Math.min(...GUNS.map(g=>g.reach)),zone+' 塔位 '+[x,y]+' · '+nearest)
    }
  }
  for(const m of MISSIONS){
    for(let w=0;w<m.waves;w++){
      const list=roster(m,w)
      assert.equal(new Set(list.map(e=>e.lane)).size,m.id<=1?1:2)
      assert.equal(list.some(e=>e.boss),m.boss&&w===m.waves-1)
    }
  }
})

test('云港防线 · 布阵、优先级、双专精、回收与战斗中恢复',()=>{
  for(let kind=0;kind<4;kind++)for(let path=0;path<2;path++){
    const b=new Siege(11,33,0)
    assert.equal(b.waveStart(),false)
    assert.ok(!b.build(-1,kind)&&!b.build(0,6))
    assert.ok(b.build(0,kind))
    assert.ok(!b.build(0,kind))
    assert.ok(!b.improve(0,path)&&b.improve(0)&&!b.improve(0)&&b.improve(0,path))
    assert.ok(!b.improve(0,path))
    for(const n of [1,2,0]){assert.ok(b.switchPriority(0));assert.equal(b.towers[0].priority,n)}
    const before=b.funds,returned=refund(b.towers[0])
    assert.equal(b.dispose(0),true)
    assert.equal(b.funds,before+returned)
    assert.equal(b.dispose(0),false)
  }
  const s=game(),b=enterRampart(s,0)
  b.build(0,0);b.build(1,1)
  checkpoint(s,b)
  assert.equal(b.castMeteor(40,80),false)
  b.waveStart()
  for(let t=0;t<4;t+=STEP)b.step()
  assert.ok(b.kills>0)
  assert.equal(b.castMeteor(-1,0),false)
  assert.equal(b.castMeteor(5,Infinity),false)
  assert.equal(checkpoint(s,b),false)
  const resumed=enterRampart(restore(s),0)
  assert.equal(resumed.kills,0)
  assert.equal(resumed.funds,35)
  assert.equal(resumed.wave,0)
  assert.equal(resumed.phase,'deploy')
})

test('云港防线 · 失守不会发奖，法术冷却、波次进度和异常存档严格校验',()=>{
  const s=game(),b=enterRampart(s,0)
  const before={...s.bag}
  b.build(7,1)
  assert.ok(checkpoint(s,b))
  for(const alter of [
    r=>r.marks[0]=4,r=>r.marks[3]=1,r=>r.doctrine=3,r=>r.pace=5,
    r=>r.active.wave=5,r=>r.active.kills=1,r=>r.active.lives=11,
    r=>r.active.funds+=50,r=>r.active.towers[7].path=1,r=>r.active.towers[7].kind=4,
    r=>r.active.towers[7].level=2,r=>r.active.towers[7].priority=4,r=>r.active.stars=1
  ]){
    const copy=structuredClone(s);alter(copy.rampart)
    assert.throws(()=>restore(copy),/防线/)
  }
  for(let w=0;w<b.m.waves&&b.won===null;w++)playWave(b)
  assert.equal(b.won,false)
  const summary=rollup(b.ledger)
  assert.equal(summary.kills,b.kills)
  assert.ok(summary.escaped.length)
  assert.equal(b.ledger.length,b.wave+1)
  assert.ok(summary.sources.every(src=>src.slot>=0||src.kind===4))
  assert.ok(summary.hits<=summary.casts)
  const result=settleRampart(s,b)
  assert.deepEqual(result.items,{})
  assert.equal(result.earned,0)
  assert.equal(s.rampart.active,null)
  assert.equal(medals(s.rampart),0)
  assert.deepEqual(s.bag,before)
  assert.ok(enterRampart(s,0))
})

test('云港防线 · 同关可分次补足星章，仅发放还没取得的物资',()=>{
  const s=game(),b=enterRampart(s,0)
  assert.ok(b.build(7,1))
  for(let w=0;w<3;w++){
    if(w!==1)assert.ok(b.improve(7,w===0?-1:0))
    playWave(b)
    if(b.phase==='deploy'){
      assert.ok(checkpoint(s,b))
      assert.deepEqual(restore(s).rampart.active,b.snapshot())
    }
  }
  const first=settleRampart(s,b)
  assert.equal(first.run,1)
  assert.deepEqual(first.items,emblemReward(b.m,0))
  const improved=run(restore(s),0)
  assert.equal(improved.run,7)
  assert.equal(improved.earned,6)
  assert.deepEqual(improved.items,{...emblemReward(b.m,1),...emblemReward(b.m,2)})
})

test('云港战报 · 弩箭不计过量伤害，陨火命中一群只计一次，改建不影响来源归属',()=>{
  const b=new Siege(0)
  assert.ok(b.build(0,0));assert.ok(b.waveStart())
  const e={...b.list[0],max:15,armor:0}
  b.summon(e);b.summon(e)
  b.attack(b.creeps[0],100,0,0,0)
  assert.ok(b.dispose(0));assert.ok(b.build(0,2))
  b.summon(e)
  const {x,y}=b.creeps[1]
  assert.ok(b.castMeteor(x,y))
  b.impact(b.shots.pop())
  const sum=rollup(b.ledger)
  assert.deepEqual([sum.damage,sum.kills,sum.casts,sum.hits],[45,3,1,1])
  assert.deepEqual(sum.sources.map(t=>[t.kind,t.slot,t.damage]),[[4,-1,30],[0,0,15]])
  assert.deepEqual(copyLedger(b.ledger,1,b.pads.length),b.ledger)
  const clone=copyLedger(b.ledger,1,b.pads.length)
  clone[0].sources[0].damage=NaN
  assert.deepEqual(copyLedger(clone,1,b.pads.length),[null])
  assert.equal(rollup(b.ledger).damage,45)
})

test('云港战报 · 旧断点可续守，暂停重开不叠加本波记录，漏过的敌军可核对路线',()=>{
  const s=game(),b=enterRampart(s,0)
  assert.ok(b.build(0,0));assert.ok(b.build(1,1))
  playWave(b)
  assert.equal(checkpoint(s,b),true)
  const previous=structuredClone(s.rampart.active)
  assert.ok(b.waveStart())
  for(let k=0;k<70;k++)b.step()
  assert.deepEqual(s.rampart.active,previous)
  delete s.rampart.active.ledger
  const world=restore(s),again=enterRampart(world,0)
  assert.deepEqual(again.ledger,[null])
  playWave(again)
  assert.equal(again.ledger.length,2)
  assert.equal(rollup(again.ledger).kills,again.kills-previous.kills)
  const weak=new Siege(0)
  assert.ok(weak.build(6,1));assert.ok(weak.waveStart());assert.ok(weak.dispose(6))
  while(weak.phase==='running'&&weak.elapsed<90)weak.step()
  const r=rollup(weak.ledger)
  assert.ok(r.escaped.length>0)
  assert.ok(r.escaped.every(x=>x.lane===0))
  assert.equal(r.kills+r.escaped.length,6)
})
