import assert from 'node:assert/strict'
import {read} from './display-kit.mjs'

// 实际点按箭头、反向滑回、查阅战利品并关闭，确认复盘保持只读。
// 小屏模拟不对称刘海和手势条，操作区必须在卡片内并能接到触摸事件。
export async function reviewLog(p,key,reward=false){
  const before=(await read(p))[key]
  const book=p.locator('.sky-popup .wing-review')
  const index=async()=>Number(await book.getAttribute('data-index'))
  const small=p.viewportSize().width===320
  const game=p.locator('#game')
  if(small)await game.evaluate(el=>{
    el.style.setProperty('--safeT','39px')
    el.style.setProperty('--safeB','20px')
  })
  try{
    await book.scrollIntoViewIfNeeded()
    const problems=await game.evaluate((el,small)=>{
      const bounds=el.getBoundingClientRect(),dialog=el.querySelector('.sky-popup')
      const issues=[],r=dialog.getBoundingClientRect()
      if(small&&(r.top<bounds.top+38||r.bottom>bounds.bottom-19))issues.push('安全边距')
      for(const node of dialog.querySelectorAll('.sky-log,.sky-buttons,.wing-page,.sky-popup button')){
        if(node.scrollWidth>node.clientWidth+2)issues.push(node.className+' 横向溢出')
        if(node.tagName!=='BUTTON')continue
        const b=node.getBoundingClientRect()
        const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
        if(!node.contains(hit)||b.height<36||b.width<36)issues.push('无法点击 '+node.textContent)
      }
      return issues
    },small)
    assert.deepEqual(problems,[])
    const pos=await index(),dir=pos>0?-1:1
    await book.locator('[data-wing-step="'+dir+'"]').tap()
    assert.equal(await index(),pos+dir)
    const r=await book.locator('.wing-page').boundingBox()
    const x=r.x+r.width*.5,y=r.y+r.height*.5
    await p.mouse.move(x-dir*28,y)
    await p.mouse.down();await p.mouse.move(x+dir*28,y,{steps:4});await p.mouse.up()
    assert.equal(await index(),pos)
    if(reward){
      const jewel=p.locator('.sky-log .jewel[data-inspect]').first()
      await jewel.tap()
      await p.locator('#object-info [data-peek-close]').tap()
      assert.equal(await index(),pos)
    }
    assert.deepEqual((await read(p))[key],before,'翻阅复盘不得再次结算')
  }finally{
    if(small)await game.evaluate(el=>{
      el.style.removeProperty('--safeT')
      el.style.removeProperty('--safeB')
    })
  }
}
