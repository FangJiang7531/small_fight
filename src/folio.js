import {prefersQuiet} from './quiet.js'
import {SIGILS,grade} from './chronicle.js'
import {img,svg,action} from './ui.js'

export const plateFile=i=>(i<8?'folio':'astral')+i
export function bookEdges(i){
  const start=i<8?0:8,n=i<8?8:6
  return {prev:start+(i-start+n-1)%n,next:start+(i-start+1)%n,index:i-start+1,n}
}
export const plateControls=(i,full=false)=>{
  const {prev,next}=bookEdges(i)
  const prefix=full?'folioFull:':'inspect:'
  return action(prefix+prev,svg('left',18),'leaf-prev','上一件')+action(prefix+next,svg('right',18),'leaf-next','下一件')
}
const modes=['sakura','spray','wood','spark','snow','beacon','galaxy','compass']
// 装饰物独立于原画。低动效模式不插入任何循环粒子。
export function marginalia(i,reduced){
  if(reduced)return ''
  let html=''
  const count=i<8?12:17
  for(let n=0;n<count;n++){
    const u=(n*43+7+i*17)%92+3,v=(n*19+29+i*3)%64+16,scale=.68+(n%4)*.17
    html+='<i style="--x:'+u+'%;--y:'+v+'%;--l:'+(-n*.56)+'s;--period:'+(4+n%5*.64)+'s;--mag:'+scale+'"></i>'
  }
  return '<span aria-hidden="true" class="page-motes '+(modes[i]||'galaxy')+'">'+html+'</span>'
}
export function enlargedFolio(s,i){
  const {index,n}=bookEdges(i)
  return '<div class="folio-canvas rarity-'+grade(i)+'" data-folio="'+i+'">'+
    img(plateFile(i),'folio-copy',SIGILS[i][0])+marginalia(i,prefersQuiet(s))+plateControls(i,true)+
    '<div class="folio-strip">'+action('inspect:'+i,svg('left',16)+' 详情','to-detail')+'<small>'+index+' / '+n+'</small>'+
    '<button type="button" data-zoom aria-pressed="false">放大</button></div></div>'
}

export function bindFolio(popup){
  let swipe=null
  function magnify(view,button){
    const next=view.classList.toggle('magnified')
    button.textContent=next?'还原':'放大'
    button.setAttribute('aria-pressed',String(next))
    view.style.setProperty('--panX','0px');view.style.setProperty('--panY','0px')
  }
  popup.addEventListener('click',e=>{
    const target=e.target.closest('[data-zoom]')
    if(target)magnify(target.closest('.folio-canvas'),target)
  })
  popup.addEventListener('pointerdown',e=>{
    swipe=null
    const view=e.target.closest('[data-folio]')
    if(!view||!e.isPrimary||e.target.closest('button')||e.button!==0)return
    const pan=view.classList.contains('magnified')
    const offset=axis=>parseFloat(view.style.getPropertyValue('--pan'+axis))||0
    swipe={id:e.pointerId,x:e.clientX,y:e.clientY,view,pan,left:offset('X'),top:offset('Y')}
    view.setPointerCapture(e.pointerId)
  })
  popup.addEventListener('pointermove',e=>{
    if(e.pointerId!==swipe?.id||!swipe.pan)return
    const {view,x,y,left,top}=swipe
    const bound=(d,len)=>Math.min(.5*len,Math.max(-.5*len,d))
    view.style.setProperty('--panX',bound(left+e.clientX-x,view.clientWidth)+'px')
    view.style.setProperty('--panY',bound(top+e.clientY-y,view.clientHeight)+'px')
  })
  popup.addEventListener('pointerup',e=>{
    if(e.pointerId!==swipe?.id)return
    const {view,pan,x,y}=swipe
    swipe=null
    const dx=e.clientX-x
    if(!pan&&Math.abs(dx)>44&&Math.abs(dx)>Math.abs(e.clientY-y)*1.3)view.querySelector(dx>0?'.leaf-prev':'.leaf-next')?.click()
  })
  popup.addEventListener('pointercancel',()=>swipe=null)
  document.addEventListener('keydown',e=>{
    if(popup.hidden||!['ArrowRight','ArrowLeft'].includes(e.key))return
    const view=popup.querySelector('[data-folio]')
    if(!view||view.classList.contains('magnified'))return
    e.preventDefault()
    view.querySelector(e.key==='ArrowRight'?'.leaf-next':'.leaf-prev')?.click()
  })
}
