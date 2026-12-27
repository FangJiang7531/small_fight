import {mobile,tap,control,read,phones} from './display-kit.mjs'
import {createWorld} from '../src/world.js'
import assert from 'node:assert/strict'
await mobile('armory',async({open,shot})=>{
  for(const size of phones){
    const s=createWorld()
    s.stage=165;s.keep=35;s.chronicle.armor=[3,10,22,45,86,156];s.chronicle.progress=4
    s.bag.ore=600
    const p=await open(size,s,{file:size[0]===430})
    assert.match(await p.locator('.forge-progress').textContent(),/升阶 · 青岚长剑/)
    await tap(p,'gather:plain')
    await shot(p,'promote')
    assert.equal((await read(p)).chronicle.armor[0],4)
    await tap(p,'open:kit:0:0')
    await shot(p,'forge')
    await tap(p,'tab:2')
    assert.equal(await p.locator('.armor-family').count(),6)
    assert.equal(await p.locator('.set-piece.done').count(),21)
    assert.equal(await p.locator('.set-breaks .active').count(),9)
    await shot(p,'codex')
    await control(p,'armorpiece:4').scrollIntoViewIfNeeded()
    await shot(p,'dragons')
    await tap(p,'armorpiece:4','temper:4')
    assert.equal((await read(p)).chronicle.armor[4],87)
    await p.reload()
    await p.locator('.forge-btn').waitFor()
    assert.equal((await read(p)).chronicle.armor[4],87)
    await p.close()
  }
})
