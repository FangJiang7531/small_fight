import {img,svg} from '../ui.js'

// 三个玩法共享同一个弹窗骨架，主画、标题、图表和复盘内容按出战场景生成。
export function chronicle({title,place,art,scene,stamp='',body,foot,state='',theme}){
  return '<section class="sky-popup '+theme+' '+state+'" role="dialog" aria-modal="true" aria-label="'+title+'">'+
    img(scene,'wing-horizon')+'<header>'+img(scene,'wing-scene')+'<div><small>'+place+'</small><b>'+title+'</b></div>'+
    img(art,'wing-actor')+(stamp?img(stamp,'wing-seal'):'')+'<i aria-hidden="true"></i></header>'+
    '<div class="sky-log">'+body+'</div><div class="sky-buttons">'+foot+'</div></section>'
}

// 复盘只读已完成的记录，不改动战局或生成额外结算。前后翻阅与横滑都能选中记录。
export function bindReview(root,on,sound){
  let reader=null,touch=null
  const button=(step,disabled)=>'<button type="button" data-wing-step="'+step+'" aria-label="'+(step<0?'上一条':'下一条')+'记录"'+
    (disabled?' disabled':'')+'>'+svg(step<0?'left':'right',17)+'</button>'
  const bind=(total,index,render,label)=>{
    touch=null
    reader={total,index,render}
    return '<section class="wing-review" aria-label="'+label+'" data-count="'+total+'" data-index="'+index+'">'+
      button(-1,index===0)+'<div class="wing-page" aria-live="polite">'+render(index)+'</div>'+button(1,index===total-1)+'</section>'
  }
  const turn=(book,step)=>{
    if(!reader||!book?.isConnected)return
    const i=reader.index+step
    if(i<0||i>=reader.total)return
    reader.index=i
    book.dataset.index=i
    book.querySelector('.wing-page').innerHTML=reader.render(i)
    book.querySelector('[data-wing-step="-1"]').disabled=i===0
    book.querySelector('[data-wing-step="1"]').disabled=i===reader.total-1
    sound('click')
  }
  on(root,'click',ev=>{
    const key=ev.target.closest('[data-wing-step]')
    if(key&&!key.disabled)turn(key.closest('.wing-review'),Number(key.dataset.wingStep))
  })
  on(root,'pointerdown',ev=>{
    if(!ev.isPrimary)return
    const area=ev.target.closest('.wing-page')
    touch=area?{book:area.closest('.wing-review'),id:ev.pointerId,x:ev.clientX,y:ev.clientY}:null
    if(area)area.setPointerCapture(ev.pointerId)
  })
  on(root,'pointerup',ev=>{
    if(!touch||touch.id!==ev.pointerId)return
    const dx=ev.clientX-touch.x,dy=ev.clientY-touch.y
    if(Math.abs(dx)>26&&Math.abs(dx)>Math.abs(dy)*1.3)turn(touch.book,dx>0?-1:1)
    touch=null
  })
  on(root,'pointercancel',()=>{touch=null})
  return bind
}
