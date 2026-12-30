import assert from 'node:assert/strict'
import {mobile,phones,tap,read} from './display-kit.mjs'
import {createWorld,force} from '../src/world.js'
import {STAR_SIGNS,SIGILS} from '../src/chronicle.js'
import {suggest,tryOutfit} from '../src/museum/model.js'

function collection(){
  const s=createWorld()
  s.stage=60;s.harbor.hints=false
  s.chronicle.sigils=SIGILS.map((_,i)=>i*2+1)
  s.chronicle.seen=SIGILS.map((_,i)=>i)
  s.chronicle.worn=[0,1,2]
  return s
}
async function swipe(p,selector,dir){
  const cd=await p.context().newCDPSession(p)
  try{
    const area=await p.locator(selector).boundingBox()
    const at=t=>[{id:1,x:area.x+area.width/2+t*dir*77,y:area.y+area.height/2+t*4}]
    const touch=(type,t)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:at(t)})
    await touch('touchStart',0)
    for(let k=1;k<=8;k++)await touch('touchMove',k/8)
    await touch('touchEnd',1)
  }finally{await cd.detach()}
}
const shown=async(p,attr,id)=>{
  await p.locator('.ms-turn[data-'+attr+'="'+id+'"]').waitFor()
  assert.equal(await p.locator('#popup').isHidden(),true,'横滑不能同时触发点击')
}
const noClip=async(p)=>{
  const clipped=await p.locator('[data-page=museum] .sheet-main').evaluate(box=>{
    const nodes=['.ms-primary','.ms-zoom','.ms-tab','.ms-starlink','.ms-prefer','.ms-more','.ms-stats>div']
    const missed=[...box.querySelectorAll('.ms-node')].filter(el=>{
      const b=el.getBoundingClientRect()
      return !el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))
    }).map(el=>el.getAttribute('aria-label')+' 被遮挡')
    return missed.concat([box,...box.querySelectorAll(nodes.join(','))].filter(el=>el.scrollWidth>el.clientWidth+3||el===box&&el.scrollHeight>el.clientHeight+2).map(el=>el.className+' '+el.clientWidth+'×'+el.clientHeight+' / '+el.scrollWidth+'×'+el.scrollHeight))
  })
  assert.deepEqual(clipped,[])
}
await mobile('museum',async({open,shot})=>{
  for(const size of phones){
    const s=collection(),low=s.settings.lowMotion=size[0]===430
    const p=await open(size,s)
    if(size[0]===320)await p.locator('#game').evaluate(g=>g.classList.add('app-android'))
    await tap(p,'open:museum')
    await shown(p,'id',0)
    await shot(p,'01-晨樱',550)
    await noClip(p)
    assert.equal(await p.locator('.ms-wheel .ms-node').count(),14)
    assert.equal(await p.locator('.ms-painting .page-motes').count(),low?0:1)
    await swipe(p,'.ms-painting',-1)
    await shown(p,'id',1)
    await p.keyboard.press('ArrowLeft')
    await shown(p,'id',0)
    await swipe(p,'.ms-wheel',1)
    await shown(p,'id',13)
    await shot(p,'02-誓剑',620)
    assert.equal(await p.locator('.ms-rim').count(),low?0:1)
    await tap(p,'museum:index:0')
    assert.equal(await p.locator('.ms-index-entry').count(),8)
    await shot(p,'02-风语目录')
    await tap(p,'museum:jump:2')
    await shown(p,'id',2)
    await tap(p,'museum:index:1','museum:jump:13')
    await shown(p,'id',13)
    assert.equal(await p.locator('.ms-more').getAttribute('data-inspect'),'sigil:13')
    await tap(p,'folioFull:13')
    await p.keyboard.press('ArrowRight')
    await p.locator('#popup [data-folio="8"]').waitFor()
    await tap(p,'dismiss')
    await shown(p,'id',13)
    await tap(p,'museum:wear:13')
    await shot(p,'03-替换')
    assert.equal(await p.locator('.ms-swap').count(),3)
    const proposed=tryOutfit(s,[0,13,2]),before=force(s)
    const expected=(proposed.delta>0?'+':'')+proposed.delta.toLocaleString('en-US')
    assert.equal(await p.locator('[data-a="museum:swap:1"] span').innerText(),'战力 '+expected)
    await tap(p,'museum:swap:1')
    const after=await read(p)
    assert.deepEqual(after.chronicle.worn,[0,13,2])
    assert.equal(force(after)-before,proposed.delta)
    await tap(p,'museum:chart')
    await shown(p,'chart',4)
    await swipe(p,'.ms-sign',-1)
    await shown(p,'chart',5)
    for(const [k,[name,ids]] of STAR_SIGNS.entries()){
      await tap(p,'museum:chart:'+k)
      await shown(p,'chart',k)
      assert.equal(await p.locator('.ms-sign .ms-node').count(),ids.length)
      assert.equal(await p.locator('.ms-starlink.selected').getAttribute('aria-label'),name)
      if(size[0]===320||k===4)await shot(p,'04-星座-'+k,low?90:385)
      await noClip(p)
    }
    await tap(p,'museum:chart:4','museum:pair:4')
    await shot(p,'05-同戴')
    await tap(p,'response:0')
    assert.deepEqual((await read(p)).chronicle.worn,[0,13,2])
    await tap(p,'museum:pair:4','response:1')
    assert.deepEqual((await read(p)).chronicle.worn,[11,12,13])
    await shot(p,'06-日冕',low?80:1690)
    await tap(p,'museum:power')
    await shot(p,'07-明细')
    await noClip(p)
    assert.equal(await p.locator('.ms-prefer').count(),6)
    const plan=suggest(await read(p),3)
    await tap(p,'museum:suggest:3')
    await shot(p,'08-配装')
    await tap(p,'response:1')
    assert.deepEqual((await read(p)).chronicle.worn,plan.ids)
    await p.reload()
    await p.locator('.forge-btn').waitFor()
    assert.deepEqual((await read(p)).chronicle.worn,plan.ids)
    await tap(p,'open:museum','museum:pick:'+plan.ids[0],'museum:wear:'+plan.ids[0])
    assert.deepEqual((await read(p)).chronicle.worn,plan.ids.slice(1))
    await tap(p,'museum:wear:'+plan.ids[0])
    assert.deepEqual((await read(p)).chronicle.worn,[...plan.ids.slice(1),plan.ids[0]])
    assert.deepEqual((await read(p)).chronicle.sigils,s.chronicle.sigils)
    await p.close()
  }
  const s=collection()
  s.stage=5;s.chronicle.worn=[2];s.chronicle.sigils[11]=0
  const p=await open(phones[0],s)
  await tap(p,'open:museum','museum:chart:0')
  await shot(p,'09-槽位限制')
  assert.match(await p.locator('.ms-primary').innerText(),/通关 2-20/)
  await tap(p,'museum:chart:4','museum:pick:11')
  await shown(p,'id',11)
  await shot(p,'10-缺件')
  assert.match(await p.locator('.ms-state').innerText(),/未收录/)
  await tap(p,'museum:index:1')
  await shot(p,'10-天穹目录')
  assert.match(await p.locator('.ms-index-brief').innerText(),/还差 1 件/)
  await tap(p,'dismiss','museum:power')
  assert.equal(await p.locator('.ms-empty').count(),2)
  await shot(p,'11-初阶')
  await p.close()
})
