// 只在切换地点或分页时做入场。库存更新、计时和服务器轮询不能打断阅读。
const easing='cubic-bezier(.18,.78,.18,1)'
const staggered=[
  ':scope > .box',':scope > .hearth-supply',':scope > .source-path',':scope > .dispatch-order',
  ':scope > .book-row',':scope > .menu-grid',':scope > .soc > .box',':scope > .notice-line',
  ':scope > .log-course > .log-entry',':scope > .supply-strip',':scope > .tome-pairs > button',
  ':scope > .harbor-shelves > button',':scope > .post-grid > button',':scope > .inventory-grid > button',
  ':scope > .menu-areas > section',':scope > .muster-list > *',':scope > .adventure-entry',':scope > .post-grid > .foe-slip',':scope > .week-stamps > .day-seal'
].join(',')

export function bindMotion(root){
  const quiet=window.matchMedia('(prefers-reduced-motion:reduce)')
  const reduced=()=>quiet.matches||root.classList.contains('reduced')
  const overlay=document.createElement('div')
  overlay.className='tap-traces'
  overlay.setAttribute('aria-hidden','true')
  root.appendChild(overlay)
  let observer=null
  const float=(node,frames,duration=265,delay=0)=>{
    if(node?.animate&&!reduced())return node.animate(frames,{duration,delay,easing,fill:'backwards'})
  }
  const emerge=(el,i=0)=>float(el,[{opacity:.52,transform:'translateY(9px)'},{opacity:1,transform:'none'}],268,Math.min(i,5)*33)
  function page(sheet,last,transition){
    observer?.disconnect()
    const id=sheet.dataset.page,tab=Number(sheet.dataset.tab),different=last?.page!==id
    if(reduced()||!different&&!transition&&Number(last.tab)===tab)return
    const scroll=sheet.querySelector('.sheet-main')
    const returning=transition==='back',swap=!different&&!returning&&transition!=='open'
    if(swap){
      const step=tab-Number(last.tab)
      float(scroll,[{opacity:.62,transform:'translateX('+Math.sign(step)*15+'px)'},{opacity:1,transform:'none'}],225)
      const current=sheet.querySelector(':scope > .tabs .active')
      if(current){
        const before=current.parentElement.children[Number(last.tab)]
        // 只移动底部金线，文字与触摸区域保持稳定。
        const line=document.createElement('i')
        line.className='wake-line'
        current.appendChild(line)
        const jump=before?before.offsetLeft-current.offsetLeft:0
        const wave=float(line,[{transform:'translateX('+jump+'px) scaleX(.65)'},{transform:'translateX(0) scaleX(1.12)',offset:.72},{transform:'none'}],330)
        if(wave)wave.onfinish=()=>line.remove()
        else line.remove()
      }
    }else{
      float(sheet,[{opacity:.72,transform:returning?'scale(.977)':'translateY(12px) scale(.991)'},{opacity:1,transform:'none'}],240)
      float(sheet.querySelector('.sheet-foot'),[{opacity:.4,transform:'translateY(8px)'},{opacity:1,transform:'none'}],280,30)
    }
    if(returning)return
    const entries=scroll.querySelectorAll(staggered)
    if(!entries.length)return
    if(!('IntersectionObserver' in window)){
      Array.from(entries).slice(0,6).forEach((el,i)=>emerge(el,i))
      return
    }
    observer=new IntersectionObserver((changes,watcher)=>{
      let i=0
      for(const {target,isIntersecting} of changes){
        if(!isIntersecting)continue
        watcher.unobserve(target)
        if(target.isConnected)emerge(target,i++)
      }
    },{root:scroll,rootMargin:'30px 0px'})
    for(const el of entries)observer.observe(el)
  }
  function uncover(el){
    if(el&&!el.hidden)float(el,[{opacity:.72},{opacity:1}],180)
  }
  function home(leaving,town){
    observer?.disconnect()
    if(leaving)float(town,[{opacity:.77,transform:'scale(.984)'},{opacity:1,transform:'none'}],265)
  }
  // 确认点击后再画水纹，滑动列表、长按与战斗操控不会产生残影。
  root.addEventListener('click',event=>{
    if(reduced())return
    const trigger=event.target.closest('button,[data-inspect],[data-a]')
    if(!trigger||trigger.closest('[hidden],[inert],:disabled,#battle,.forge-btn,.harvest-ground')||!trigger.getClientRects().length)return
    const r=root.getBoundingClientRect(),b=trigger.getBoundingClientRect()
    const x=(event.detail?event.clientX:b.left+b.width/2)-r.left
    const y=(event.detail?event.clientY:b.top+b.height/2)-r.top
    const spark=document.createElement('i')
    spark.style.left=x+'px';spark.style.top=y+'px'
    spark.innerHTML='<u></u><b></b><b></b><b></b>'
    while(overlay.childElementCount>=4)overlay.firstChild.remove()
    overlay.appendChild(spark)
    spark.addEventListener('animationend',e=>{if(e.target===spark)spark.remove()})
    setTimeout(()=>spark.remove(),600)
  },true)
  function settle(){
    if(!reduced())return
    observer?.disconnect();overlay.replaceChildren()
  }
  quiet.addEventListener?.('change',settle)
  return {page,home,uncover,settle}
}
