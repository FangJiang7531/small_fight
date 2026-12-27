import {mobile,tap,control,read} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import assert from 'node:assert/strict'

await mobile('recovery',async({open,shot})=>{
  const s=createWorld()
  s.stage=18;s.settings.muted=true
  const p=await open([390,844],s,{allowOffline:true})
  let sessions=0,reads=0
  p.on('request',r=>{
    if(r.url().endsWith('/api/session'))sessions++
    if(r.url().endsWith('/api/state'))reads++
  })
  await tap(p,'open:guild','social:connect')
  await control(p,'social:create').waitFor()
  const id=await p.locator('.soc-id').innerText()
  await p.context().setOffline(true)
  await p.getByText('等待网络恢复',{exact:true}).waitFor()
  assert.ok(await control(p,'social:connect').isDisabled())
  await shot(p,'offline')
  await p.context().setOffline(false)
  await control(p,'social:create').waitFor()
  assert.equal(await p.locator('.soc-id').innerText(),id)
  assert.equal(reads,1)
  assert.equal(sessions,1)
  await shot(p,'online')
  let failed=0
  await p.route('**/api/state',async route=>{
    if(failed++===0)await route.abort('timedout')
    else await route.continue()
  })
  await p.evaluate(()=>window.dispatchEvent(new Event('online')))
  await p.getByText('网络波动，正在核对同服状态。').waitFor()
  assert.ok(await control(p,'social:create').isVisible())
  await shot(p,'slow')
  await p.getByText('网络波动，正在核对同服状态。').waitFor({state:'hidden'})
  assert.equal(failed,2)
  await tap(p,'home','open:chat','tab:2')
  const prior=await read(p)
  const sent=[]
  await p.route('**/api/action',async route=>{
    const data=route.request().postDataJSON()
    sent.push(data)
    if(sent.length<=2){
      const answer=await route.fetch()
      assert.ok(answer.ok())
      await route.fulfill({status:200,contentType:'application/json',body:'{"state":{'})
    }else await route.continue()
  })
  await tap(p,'social:claimAll')
  await p.getByText('暂时失联',{exact:true}).waitFor()
  assert.equal((await read(p)).bag.feather,prior.bag.feather)
  await shot(p,'pending')
  await p.reload()
  await tap(p,'open:chat','tab:2')
  await control(p,'social:retry').waitFor()
  await shot(p,'resume')
  await tap(p,'social:retry','response:0')
  const received=await read(p)
  assert.equal(sent.length,3)
  assert.deepEqual(sent[0],sent[1])
  assert.deepEqual(sent[0],sent[2])
  assert.equal(sessions,1)
  assert.equal(received.bag.feather,prior.bag.feather+2)
  assert.ok(await control(p,'social:claimAll').isDisabled())
  await p.reload()
  assert.equal((await read(p)).bag.feather,received.bag.feather)
  assert.equal(sessions,1)
  await p.close()
})
