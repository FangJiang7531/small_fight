import test from 'node:test'
import assert from 'node:assert/strict'
import * as W from '../src/world.js'
import {decodeSave,SAVE_KEY,saveTo,readSave,fileResume} from '../src/save.js'
import {PACKS,TROOPS} from '../src/content.js'
const now=Date.parse('2027-01-31T15:59:55Z')
const world=()=>W.createWorld(now)
const restored=s=>decodeSave(JSON.stringify(s),s.clock)

test('无付费流程可以采集、满编、招募、领奖与升级',()=>{
  const s=world(),power=W.force(s)
  for(let i=0;i<5;i++) W.harvest(s)
  assert.ok(W.mission(s).ready)
  W.claim(s,'mission')
  assert.ok(W.train(s,1,3))
  assert.ok(W.claim(s,'mission'))
  assert.ok(W.hire(s,1))
  assert.ok(W.claim(s,'mission'))
  assert.ok(!W.hire(s,1)&&!W.hire(s,3))
  assert.ok(W.upgrade(s,'keep'))
  assert.ok(W.force(s)>power)
  assert.equal(s.mission,3)
  assert.equal(W.claim(s,'mission'),undefined)
  assert.equal(restored(s).keep,2)
})
test('资源不会倒扣，编制上限与撤回、预设切换保持守恒',()=>{
  const s=world(),start={...s.bag}
  W.savePreset(s,0)
  assert.equal(W.train(s,0,6),false)
  assert.equal(W.train(s,5,1),false)
  assert.ok(W.train(s,0,5))
  assert.equal(W.teamCap(s),W.troopCount(s))
  assert.ok(W.train(s,0,-5))
  assert.deepEqual(s.bag,start)
  assert.ok(W.train(s,1,1))
  assert.ok(W.swapPreset(s,0))
  assert.deepEqual(s.bag,start)
  assert.ok(restored(s).presets[0])
  for(let i=0;i<TROOPS.length;i++)assert.equal(W.train(s,i,-999),false)
  s.bag.wood=0
  assert.equal(W.train(s,1,1),false)
  assert.equal(W.upgrade(s,'keep'),0)
})
test('体验商品固定到账、首档翻倍、永久权益与回执',()=>{
  let s=world()
  for(const pack of PACKS){
    const res=W.purchase(s,pack.id)
    assert.ok(res)
    if(pack.id==='first')assert.ok(res.hero&&s.heroes[2])
    if(pack.once||pack.daily||pack.days)assert.equal(W.purchase(s,pack.id),undefined)
    if(pack.tab===2){
      assert.equal(res.items.gem,pack.rewards.gem*2)
      assert.equal(W.purchase(s,pack.id).items.gem,pack.rewards.gem)
    }
    s=restored(s)
  }
  assert.ok(s.auto&&W.vip(s)>0)
  assert.ok(W.claim(s,'vip'))
  assert.ok(!W.claim(s,'vip'))
  s.glory=365
  assert.deepEqual(W.claim(s,'pass'),{coin:1950,ore:12,gem:225,ticket:3,star:12})
  assert.ok(!W.claim(s,'pass'))
  assert.ok(W.upgrade(s,'keep'))
  assert.deepEqual(W.claim(s,'fund'),{gem:300})
  assert.ok(!W.claim(s,'fund'))
})
test('跨北京时间零点、月卡补发至第 30 天，倒退时钟不会重复发放',()=>{
  const s=world(),g=s.bag.gem
  W.claim(s,'login')
  W.purchase(s,'month')
  assert.equal(s.bag.gem,g+500)
  assert.equal(W.tick(s,now+4999).days,0)
  assert.equal(W.tick(s,now+5000).days,1)
  assert.equal(s.today.login,false)
  assert.equal(W.tick(s,now+W.DAY*90).days,28)
  assert.equal(s.bag.gem,g+3400)
  assert.equal(W.tick(s,now).days,0)
  assert.ok(W.purchase(s,'month'))
})
test('离线收益有上限，抖动与暂停不会重复计入',()=>{
  const s=world()
  W.tick(s,now+10000)
  W.purchase(s,'auto')
  const start=s.bag.coin
  W.tick(s,s.clock+499);W.tick(s,s.clock+501)
  assert.equal(s.bag.coin,start+W.rate(s).coin)
  W.tick(s,s.clock+W.DAY*40)
  assert.equal(s.bag.coin,start+W.rate(s).coin*43201)
  s.auto=false
  assert.deepEqual(W.tick(s,s.clock+W.DAY).items,{})
})
test('坏档回退与不可信数据拒绝',()=>{
  const s=world()
  const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
  saveTo(store,s)
  W.harvest(s)
  saveTo(store,s,true)
  data.set(SAVE_KEY,'broken')
  assert.ok(readSave(store,now).restored)
  for(const bad of [{team:[0,0]},{army:[99]},{name:'<>'},{heroes:[null]},{bag:{coin:-1}},{today:null},{dragons:[0,0,0]}]){
    assert.throws(()=>restored({...s,...bad}))
  }
  assert.equal(saveTo({setItem(){throw Error()}},s),false)
})
test('主线关卡与领主等级边界',()=>{
  assert.equal(W.stageInfo(20).elite,true)
  assert.equal(W.stageInfo(21).tag,'2-1')
  assert.equal(W.stageInfo(241).round,2)
  for(let l=1;l<100;l++)assert.equal(W.level({xp:W.xpAt(l)}),l)
})


test('单文件页签可恢复被浏览器遗忘的进度，持久存档优先，写入失败仍发出提示',()=>{
  function store(){
    const local=new Map()
    return {getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v)}
  }
  const s=W.createWorld(),primary=store(),tab=store(),empty=store()
  assert.equal(saveTo(primary,s,true,tab),true)
  W.harvest(s)
  const locked={setItem(){throw Error('禁止写入')},getItem(){throw Error('禁止读取')}}
  assert.equal(saveTo(locked,s,true,tab),false)
  assert.equal(readSave(empty,s.clock,tab).state.today.taps,1)
  assert.equal(readSave(empty,s.clock,tab).fromTab,true)
  assert.equal(readSave(primary,s.clock,tab).state.today.taps,0)
  assert.equal(saveTo(primary,s,true,locked),true)
  assert.equal(readSave(primary,s.clock,locked).state.today.taps,1)
})

test('离线文件仅在原页刷新时采用最新的同角色快照，回退或不同角色不覆盖',()=>{
  const s=W.createWorld(),history={state:{extra:17},replaceState(v){this.state=v}}
  const stale=JSON.stringify(s),storage={getItem:()=>stale}
  const page=fileResume(history,true)
  W.tick(s,s.clock+3000);s.sky.best[0]=1133;s.sky.medals[0]=3;s.stage=11
  page.snapshot(s)
  assert.equal(history.state.extra,17)
  assert.equal(readSave(storage,s.clock,null,page).state.sky.best[0],1133)
  assert.equal(readSave(null,s.clock,null,page).state.sky.medals[0],3)
  assert.equal(readSave(storage,s.clock,null,fileResume(history,false)).state.stage,0)
  const other=W.createWorld(s.created+1)
  assert.equal(readSave({getItem:()=>JSON.stringify(other)},s.clock,null,page).state.created,other.created)
  const restricted=fileResume({get state(){throw new Error('不可读')},replaceState(){throw new Error('不可写')}},true)
  restricted.snapshot(s)
  assert.equal(readSave(storage,s.clock,null,restricted).state.created,s.created)
})
