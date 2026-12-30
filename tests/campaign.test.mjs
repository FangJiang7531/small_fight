import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chapterView,track,trail,BOOKS} from '../src/campaign/chart.js'
import {createWorld,prize} from '../src/world.js'
import {CHAPTERS} from '../src/content.js'
import {markPreview} from '../src/chronicle.js'

test('十二章航图、二百四十个据点、六十段航志都能访问，下一环重用章节而不透支奖励',()=>{
  const s=createWorld()
  assert.equal(BOOKS.length,CHAPTERS.length)
  for(const [i,b] of BOOKS.entries()){
    const points=track(i)
    assert.equal(b.length,6)
    assert.ok(existsSync('assets/art/'+b[0]+'.webp'))
    assert.equal(new Set(points.map(a=>a.join(':'))).size,20)
    assert.ok(points.every(([x,y])=>x>=25&&x<=335&&y>25&&y<280))
    assert.equal(trail(points).length,19)
  }
  for(let n=1;n<=300;n++){
    s.stage=n-1
    const v=chapterView(s)
    assert.ok(v.first&&!v.ahead)
    assert.equal(v.n,n)
    assert.equal(v.entries.filter(r=>r.open).length,1+Math.floor((n-1)%20/5))
    assert.deepEqual(v.gain,{...prize(n,true),...markPreview({stage:n},'stage')})
    s.stage=n
    const replay=chapterView(s,{replay:n})
    assert.deepEqual(replay.gain,prize(n,false))
    if(n%20===0)assert.ok(replay.entries.every(r=>r.open))
  }
})
test('同章可侦察未通关节点，不能跨到未到达的章节',()=>{
  const s=createWorld()
  s.stage=10
  const copy=JSON.stringify(s)
  assert.ok(chapterView(s,{replay:20}).ahead)
  assert.equal(chapterView(s,{replay:21}).n,11)
  assert.equal(chapterView(s,{replay:-5}).n,11)
  assert.equal(chapterView(s,{replay:2.3}).n,11)
  assert.equal(JSON.stringify(s),copy)
})
