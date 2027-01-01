import {esc,img,svg} from '../ui.js'
import {rankGlyph,jewelTrail} from '../rank-art.js'
import {landmark} from './scenes.js'
import {lookup} from './codex.js'

// 展台刻度、月相和星轨随品级逐层点亮，普通物资只照亮一圈底座。
function stand(rank){
  const spokes=Array.from({length:rank>=5?12:6},(_,i)=>'<path transform="rotate('+i*(rank>=5?30:60)+' 100 100)" d="M100 1l4 9-4 8-4-8Z"/>').join('')
  const moon='<path d="M62 25A84 84 0 0 0 62 175Q20 143 26 96T62 25Z"/>'
  return '<svg class="relic-orbit" viewBox="0 0 200 200" aria-hidden="true"><g stroke="currentColor" fill="none"><circle cx="100" cy="100" r="89" stroke-dasharray="1 4"/>'+
    (rank>=2?'<circle cx="100" cy="100" r="78" stroke-width=".7"/>':'')+
    (rank>=4?'<path d="M100 8 192 100 100 192 8 100Z M35 35H165V165H35Z" opacity=".8"/>':'')+
    (rank===6?'<ellipse cx="100" cy="100" rx="98" ry="54" transform="rotate(-32 100 100)"/><ellipse cx="100" cy="100" rx="98" ry="54" transform="rotate(32 100 100)"/>':'')+
    '</g><g fill="currentColor">'+(rank>=1?spokes:'')+(rank===3?moon+'<g transform="rotate(180 100 100)">'+moon+'</g>':'')+'</g></svg>'
}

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
    if(!root.classList.contains('reduced')&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
      const cover=prior.find(([el])=>!el.hidden&&!el.inert)?.[0]
      cover?.animate([{opacity:.72},{opacity:1}],{duration:180,easing:'ease-out'})
    }
    prior=[]
    if(prev?.isConnected&&!prev.closest('[inert],[hidden]'))prev.focus({preventScroll:true})
    prev=null;d=null
    return true
  }
  const command=(to,body,cls,off=false,index=0)=>'<button type="button" style="--order:'+index+'" class="'+cls+'" data-destination="'+esc(to)+'"'+(off?' disabled':'')+'>'+body+'</button>'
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
    const header='<header><div class="object-image">'+stand(d.grade)+img(d.pic)+jewelTrail(d.grade)+'</div><div class="object-caption"><small>'+rankGlyph(d.grade)+
      d.quality+'</small><h2>'+esc(d.name)+'</h2><b>'+esc(d.status)+'</b></div><button class="object-x" aria-label="关闭物品介绍" data-peek-close>'+svg('close',18)+'</button></header>'
    const paths=d.paths.map(({place,to,label,detail,locked},i)=>command(to,landmark(place)+'<div><b>'+esc(label)+'</b>'+(detail?'<small>'+esc(detail)+'</small>':'')+'</div>'+
      (locked?'<span>'+svg('lock',12)+esc(locked)+'</span>':'')+(!inBattle?svg('right',16):''),'object-path',inBattle,i)).join('')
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
