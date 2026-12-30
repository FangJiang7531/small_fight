import {esc,img,svg} from '../ui.js'
import {rankGlyph,jewelTrail} from '../rank-art.js'
import {lookup} from './codex.js'

// 详情独立于页面栈与奖励对话框。返回时原有按钮、卷动位置和演出都不会被重建。
export function bindDetails({root,state,visit,battle,sound,stopPress}){
  const region=document.createElement('div')
  region.id='object-info'
  region.hidden=true;root.appendChild(region)
  let prev=null,prior=[],d=null
  function hide(){
    if(region.hidden)return false
    region.hidden=true
    region.replaceChildren()
    for(const [el,inert] of prior)el.inert=inert
    prior=[]
    if(prev?.isConnected&&!prev.closest('[inert],[hidden]'))prev.focus({preventScroll:true})
    prev=null;d=null
    return true
  }
  const command=(to,body,cls,off=false)=>'<button type="button" class="'+cls+'" data-destination="'+esc(to)+'"'+(off?' disabled':'')+'>'+body+'</button>'
  function show(key,source){
    const item=lookup(state(),key)
    if(!item)return false
    stopPress()
    const inBattle=!!battle()
    if(inBattle)battle().stopAuto?.()
    sound('click')
    if(region.hidden){
      prev=source||document.activeElement
      prior=[...root.querySelectorAll(':scope > #home,:scope > #popup,:scope > #layer,:scope > #battle')].map(el=>[el,el.inert])
      for(const [el] of prior)el.inert=true
    }
    d=item
    const header='<header><div class="object-image">'+img(d.pic)+rankGlyph(d.grade)+jewelTrail(d.grade)+'</div><div class="object-caption"><small>'+
      d.quality+'</small><h2>'+esc(d.name)+'</h2><b>'+esc(d.status)+'</b></div><button class="object-x" aria-label="关闭物品介绍" data-peek-close>'+svg('close',18)+'</button></header>'
    const paths=d.paths.map(({to,label,detail,locked})=>command(to,'<div><b>'+esc(label)+'</b>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</div>'+
      (locked?'<span>'+svg('lock',12)+esc(locked)+'</span>':'')+(!inBattle?svg('right',16):''),'object-path',inBattle)).join('')
    const foot=inBattle?command('','回到战报','btn wide'):command('','返回','btn dark')+command(d.main,d.useLabel,'btn grow')
    region.hidden=false
    region.innerHTML='<section class="object-sheet rarity-'+d.grade+'" role="dialog" aria-modal="true" aria-label="'+esc(d.name)+'详情">'+header+
      '<div class="object-scroll"><p>'+esc(d.text)+'</p><h3>'+d.section+(inBattle?'<small>退出战斗后可前往</small>':'')+'</h3>'+paths+'</div><footer>'+foot+'</footer></section>'
    region.querySelector('.object-x').focus({preventScroll:true})
    return true
  }
  function activate(e){
    if(!region.hidden){
      if(!region.contains(e.target))return
      e.stopPropagation()
      const goto=e.target.closest('[data-destination]')
      if(goto&&!goto.disabled){
        const to=goto.dataset.destination
        hide()
        if(to&&!battle())visit(to)
      }else if(e.target===region||e.target.closest('[data-peek-close]'))hide()
      return
    }
    const trigger=e.target.closest('[data-inspect]')
    if(!trigger||trigger.closest('[inert],[hidden]'))return
    // 保留主按钮行为，成本与战利品都有独立触控区。
    if(trigger.parentElement?.closest('button'))return
    if(show(trigger.dataset.inspect,trigger)){
      e.preventDefault();e.stopPropagation()
    }
  }
  root.addEventListener('click',activate,true)
  root.addEventListener('keydown',e=>{
    if(!region.hidden&&e.key==='Tab'){
      const buttons=Array.from(region.querySelectorAll('button:not(:disabled)'))
      if(!e.shiftKey&&e.target===buttons.at(-1)){e.preventDefault();buttons[0].focus()}
      if(e.shiftKey&&e.target===buttons[0]){e.preventDefault();buttons.at(-1).focus()}
    }
    if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-inspect]:not(button)')){
      e.preventDefault();activate(e)
    }
  },true)
  return {show,hide,active:()=>!region.hidden}
}
