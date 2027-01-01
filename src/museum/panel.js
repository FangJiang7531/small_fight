import {prefersQuiet} from '../quiet.js'
import {SIGILS,STAR_SIGNS,QUALITY,grade,crestBonus,exhibitBonus,album,firstVolumeBonus,museumBonuses,signState,socketCount} from '../chronicle.js'
import {stageTag} from '../world.js'
import {plateFile,marginalia} from '../folio.js'
import {rankGlyph,brackets} from '../rank-art.js'
import {action,img,svg,num} from '../ui.js'
import {strategies,sameOutfit,validOutfit,forSign,suggest,tryOutfit} from './model.js'
import {drawings,sketch} from './chart.js'

const percent=n=>Number((n*100).toFixed(2))+'%'
const nameOf=i=>SIGILS[i][0]
const count=c=>c.sigils.filter(Boolean).length
const change=n=>n>0?'+'+num(n):num(n)
const loop=(i,n)=>(i+n)%n
const pick=(id,body,cls,title)=>action('museum:'+id,body,cls,title)
const crown='<i class="ms-gem" aria-hidden="true"></i>'
const info=(i,body)=>'<button type="button" class="ms-more" data-inspect="sigil:'+i+'" aria-label="'+nameOf(i)+'效果与获取方式">'+body+svg('info',16)+'</button>'
const selected=p=>SIGILS[p.i]?p.i:0
function rim(q,lowMotion){
  if(lowMotion||q<3)return ''
  const stroke=' width="100" height="146" x="2" y="2" rx="11" pathLength="100"'
  return '<svg class="ms-rim" aria-hidden="true" viewBox="0 0 104 150" preserveAspectRatio="none">'+
    '<rect'+stroke+' class="ms-trace"/><rect'+stroke+' class="ms-lamps"/>'+
    (q>=6?'<rect'+stroke+' class="ms-prisms"/>':'')+'</svg>'
}
function star(s,i,{x,y},focus){
  const c=s.chronicle,owned=!!c.sigils[i],equipped=c.worn.includes(i)
  const cls='ms-node rarity-'+grade(i)+(focus===i?' ms-focus':'')+(owned?' ms-lit':'')+(equipped?' ms-on':'')
  const title=nameOf(i)+'，'+(equipped?'佩戴中':owned?'已入馆':'未收录')
  return '<button type="button" aria-label="'+title+'" data-a="museum:pick:'+i+'" class="'+cls+'" style="--x:'+x+'%;--y:'+y+'%"><span>'+
    img('cre'+i)+(equipped?svg('check',12):'')+'</span>'+(focus===undefined?'<small>'+nameOf(i)+'</small>':'')+'</button>'
}
function titleRow(kind,i,n,title){
  return '<div class="ms-title">'+
    pick(kind+':'+loop(i-1,n),svg('left',23),'ms-prev','上一个')+
    '<strong aria-live="polite">'+title+'</strong>'+
    pick(kind+':'+loop(i+1,n),svg('right',23),'ms-next','下一个')+'</div>'
}
function dial(){
  const ticks=Array.from({length:84},(_,i)=>'M160 '+(i%6?7:3)+'V'+(i%6?10:14))
  return '<svg class="ms-dial" aria-hidden="true" viewBox="0 0 320 320">'+
    '<circle cx="160" cy="160" r="153"/><circle cx="160" cy="160" r="134"/><circle cx="160" cy="160" r="111"/>'+
    '<g>'+ticks.map((d,i)=>'<path transform="rotate('+i*360/84+' 160 160)" d="'+d+'"/>').join('')+'</g>'+
    '<g class="ms-orrery"><circle cx="160" cy="160" r="106" stroke-dasharray="1 4"/>'+
    '<path d="M10 160H310M160 10V310M51 51L269 269M51 269L269 51"/>'+
    '<ellipse transform="rotate(-32 160 160)" cx="160" cy="160" rx="140" ry="55"/>'+
    '<ellipse transform="rotate(32 160 160)" cx="160" cy="160" rx="140" ry="55"/></g></svg>'
}
function volume(c,tier){
  const {ids}=album(c,tier)
  const have=ids.filter(i=>c.sigils[i]).length,complete=have===ids.length
  const text=(tier?'天穹':'风语')+'册 · '+have+' / '+ids.length
  const books=ids.map(id=>{
    const n=c.sigils[id]
    const status=c.worn.includes(id)?'佩戴中':!n?'未收录':n>=21?'满阶':n+' 阶'
    return pick('jump:'+id,img('cre'+id)+'<span><b>'+nameOf(id)+'</b><small>'+status+' · '+SIGILS[id][2]+'</small></span>',
      'ms-index-entry rarity-'+grade(id)+(n?'':' ms-missing'),nameOf(id)+'，'+status)
  }).join('')
  const bonus='首册集齐　全军攻击与生命 +'+percent(firstVolumeBonus(tier))
  return {text,body:'<div class="ms-index-brief">'+bonus+'<b>'+(complete?'已生效':'还差 '+(ids.length-have)+' 件')+'</b></div>'+
    '<div class="ms-register">'+books+'</div><p class="ms-index-note">点选藏品回到星盘，可查看原画、来源和关联星座。</p>'}
}
function exhibit(s,p){
  const i=selected(p),c=s.chronicle,q=grade(i),[name,verse,attr]=SIGILS[i]
  const owned=c.sigils[i],wearing=c.worn.includes(i),tier=Number(i>=8)
  const nodes=SIGILS.map((_,k)=>{
    const theta=2*Math.PI*k/SIGILS.length
    return star(s,k,{x:50+41.875*Math.sin(theta),y:50-41.875*Math.cos(theta)},i)
  }).join('')
  const photo=img(plateFile(i),'ms-photo',name)+marginalia(i,prefersQuiet(s))+brackets(q)+rim(q,prefersQuiet(s))+
    '<span class="ms-foil"></span><span class="ms-corner">'+rankGlyph(q)+QUALITY[q][0]+'</span>'+
    '<span class="ms-zoom">轻触赏画　左右翻页</span>'
  const portrait=action('folioFull:'+i,photo,'ms-painting rarity-'+q,'全屏欣赏'+name)
  const wear=wearing?'卸下':c.worn.length<socketCount(s)?'佩戴':'替换佩戴'
  const links=STAR_SIGNS.filter(([,ids])=>ids.includes(i))
  const status=wearing?'佩戴中':owned?'已入馆':'未收录'
  return '<div class="ms-turn" data-direction="'+(p.flip||1)+'" data-id="'+i+'">'+
    '<div class="ms-wheel">'+
    pick('index:0','<span>风语'+svg('right',12)+'</span><b>'+c.sigils.slice(0,8).filter(Boolean).length+'/8</b>','ms-index ms-wind','风语册目录')+
    pick('index:1','<span>天穹'+svg('right',12)+'</span><b>'+c.sigils.slice(8).filter(Boolean).length+'/6</b>','ms-index ms-night','天穹册目录')+
    dial()+nodes+'<div class="ms-frame">'+portrait+'</div>'+
    '<span class="ms-page">'+String(i+1).padStart(2,'0')+' / 14</span>'+
    '<span class="ms-state">'+status+'</span></div>'+
    '<div class="ms-caption">'+titleRow('pick',i,SIGILS.length,name+(owned?'<em>'+Math.min(21,owned)+' 阶'+(owned>=21?'·满':'')+'</em>':''))+
    '<p>'+verse+'</p></div></div>'+
    '<div class="ms-control">'+info(i,'<span>佩戴　'+attr+' <b>+'+percent(crestBonus(c,i))+'</b></span><span>陈列　'+attr+' <b>+'+percent(exhibitBonus(i))+'</b></span>')+
    '<div class="ms-acts"><div class="ms-associate">'+links.map(l=>pick('chart:'+STAR_SIGNS.indexOf(l),crown+l[0]+svg('right',14),'ms-connected','查看'+l[0])).join('')+'</div>'+
    (owned?pick('wear:'+i,wear,'ms-primary') :action('open:vault:'+tier,img(tier?'edict':'windmark')+'前往收录','ms-primary'))+'</div></div>'
}
function signs(s,p){
  const c=s.chronicle,k=STAR_SIGNS[p.sign]?p.sign:0,[name,ids,team,worn]=STAR_SIGNS[k]
  const {lit,linked,missing}=signState(c,k),scene=drawings[k]
  const select=STAR_SIGNS.map(([label,list],n)=>{
    const {lit,linked}=signState(c,n)
    return pick('chart:'+n,img('cre'+list[0])+'<span>'+label.slice(0,-1)+'</span>',
      'ms-starlink'+(k===n?' selected':'')+(lit?' lit':'')+(linked?' active':''),label)
  }).join('')
  const stars=scene.pins.map(([x,y],j)=>star(s,ids[j],{x:x/3,y:y/2.64})).join('')
  const effect=([key,n],caption,on)=>'<span class="'+(on?'lit':'')+'">'+caption+'　'+key+' <b>+'+percent(n)+'</b>'+(on?svg('check',14):'')+'</span>'
  const slots=socketCount(s),short=slots<ids.length
  const go=linked?pick('power','佩戴中 · 查看','ms-primary'):
    !lit?pick('pick:'+missing[0],'查看缺件','ms-primary'):
    short?action('open:story','通关 '+stageTag(ids.length===3?40:12),'ms-primary'):pick('pair:'+k,'整组佩戴','ms-primary')
  return '<div class="ms-turn" data-chart="'+k+'"><div class="ms-sign'+(lit?' lit':'')+(linked?' active':'')+'">'+
    sketch(scene)+stars+'</div>'+
    '<div class="ms-caption">'+titleRow('chart',k,STAR_SIGNS.length,name+'<em>'+(ids.length-missing.length)+' / '+ids.length+'</em>')+
    '<p>'+scene.verse+'</p></div></div>'+
    '<div class="ms-control"><div class="ms-stars">'+select+'</div>'+
    '<div class="ms-acts"><div class="ms-effects">'+effect(team,'集齐',lit)+effect(worn,'同戴',linked)+'</div>'+go+'</div></div>'
}
function strength(s){
  const c=s.chronicle,stats=museumBonuses(c),slots=socketCount(s)
  const outfit=[0,1,2].map(k=>{
    const i=c.worn[k],gate=stageTag(k===1?12:40)
    if(i!=null)return pick('pick:'+i,img(plateFile(i),'ms-photo')+brackets(grade(i))+'<b>'+nameOf(i)+'</b>','ms-worn rarity-'+grade(i))
    return k>=slots?action('open:story',svg('lock',21)+'<span>'+gate+' 开放</span>','ms-worn ms-empty'):
      pick('pick:'+Math.max(0,c.sigils.findIndex((n,id)=>n>0&&!c.worn.includes(id))),svg('plus',24)+'<span>选择藏品</span>','ms-worn ms-empty')
  }).join('')
  const signs=STAR_SIGNS.filter((_,k)=>signState(c,k).lit).length
  const number=(n,tag='span')=>'<'+tag+'>'+(n?'+'+percent(n):'—')+'</'+tag+'>'
  const details=Object.keys(stats.total).map(stat=>'<div><b>'+stat+'</b>'+number(stats.display[stat])+number(stats.wear[stat])+
    number(stats.collection[stat]+stats.active[stat])+number(stats.full[stat])+number(stats.total[stat],'strong')+'</div>').join('')
  return '<section class="ms-power"><header><b>佩戴 '+c.worn.length+' / '+slots+'</b><span>入馆 '+count(c)+' / 14　星座 '+signs+' / 7</span></header>'+
    '<div class="ms-stands">'+outfit+'</div>'+
    '<div class="ms-stats"><div><b>全军</b><span>陈列</span><span>佩戴</span><span>星座</span><span>首册</span><strong>合计</strong></div>'+details+'</div>'+
    '<p>首件入馆即生效。佩戴增益每阶增加首阶的 5%，最多 20 次。集齐星座后，同戴还能再加一档。</p>'+
    '<h4>选择配装偏好</h4><div class="ms-strategies">'+strategies.map((name,k)=>pick('suggest:'+k,name,'ms-prefer')).join('')+'</div>'+
    '<p>确认后换装。同服公平竞技使用统一属性。</p></section>'
}
export function museumPanel(s,p){
  const state=p.room||'pick'
  const tabs=[['pick','星盘','cre7'],['chart','星座','cre6'],['power','加成','cre13']]
  const links=tabs.map(([key,title,art])=>pick(key,img(art)+title,'ms-tab'+(key===state?' selected':''))).join('')
  return {wallet:false,title:'星轨收藏馆',html:'<section class="ms-showcase">'+
    (state==='pick'?exhibit(s,p):state==='chart'?signs(s,p):strength(s))+
    '</section>',foot:'<nav class="ms-footer">'+links+'</nav>'}
}

function proposal(c,{ids,before,after,delta}){
  const members=ids.map(i=>'<span>'+img('cre'+i)+nameOf(i)+'</span>').join('')
  const differences=Object.keys(after).filter(t=>Math.abs(after[t]-before[t])>1e-8).map(t=>
    '<p>'+t+'　'+percent(before[t])+'　→　<b class="'+(after[t]>before[t]?'good':'')+'">'+percent(after[t])+'</b></p>').join('')
  const linked=STAR_SIGNS.filter((_,k)=>signState(c,k,ids).linked).map(([label])=>label)
  return '<div class="ms-preview"><div>'+members+'</div>'+
    '<b>战力变化　'+change(delta)+'</b>'+differences+(linked.length?'<p>同戴效果　'+linked.join('、')+'</p>':'')+'</div>'
}
export function handleMuseum(s,p,k,i,{refresh,changeStat,showDialog,hideDialog,toast,open}){
  if(p?.key!=='museum')return
  const c=s.chronicle
  const draw=room=>{
    p.room=room
    refresh()
    const pane=document.querySelector('.sheet[data-page="museum"] .sheet-main')
    if(pane)pane.scrollTop=0
  }
  const wear=(ids,note)=>{
    if(!validOutfit(s,ids)||sameOutfit(c.worn,ids))return
    changeStat(()=>{c.worn=ids.slice()},note)
  }
  if(k==='index'&&(i===0||i===1)){
    const {text,body}=volume(c,i)
    showDialog(text,body,[['返回星盘','blue']])
    return
  }
  if(k==='jump'){
    if(!SIGILS[i])return
    hideDialog()
    k='pick'
  }
  if(k==='pick'){
    const old=selected(p)
    const id=SIGILS[i]?i:old
    p.flip=loop(id-old,SIGILS.length)>SIGILS.length/2?-1:1
    p.i=id
    draw('pick')
  }else if(k==='chart'){
    const origin=STAR_SIGNS.findIndex(([,list])=>list.includes(selected(p)))
    p.sign=STAR_SIGNS[i]?i:p.room!=='power'?origin:p.sign||0
    draw('chart')
  }else if(k==='power')draw('power')
  else if(k==='wear'&&c.sigils[i]&&selected(p)===i){
    if(c.worn.includes(i))wear(c.worn.filter(id=>id!==i),'已卸下')
    else if(c.worn.length<socketCount(s))wear([...c.worn,i],'已佩戴')
    else{
      const buttons=c.worn.map((id,slot)=>{
        const ids=c.worn.slice();ids[slot]=i
        const plan=tryOutfit(s,ids)
        return plan?pick('swap:'+slot,img('cre'+id)+'<b>'+nameOf(id)+'</b><span>战力 '+change(plan.delta)+'</span>','ms-swap'):''
      }).join('')
      showDialog('替换佩戴','<p>佩戴'+nameOf(i)+'，换下哪一件？</p>'+buttons,[['取消','dark']])
    }
  }else if(k==='swap'&&c.worn[i]!=null){
    const ids=c.worn.slice();ids[i]=selected(p)
    hideDialog();wear(ids,'已替换')
  }else if(k==='pair'||k==='suggest'){
    const plan=k==='pair'?tryOutfit(s,forSign(s,i)):suggest(s,i)
    if(!plan){
      if(!count(c))showDialog('收藏馆尚无藏品','<p>主线首胜可得风印。先在风语珍阁收录一件藏品。</p>',
        [['返回','dark'],['前往收录','',()=>open('vault')]])
      else toast('需要集齐藏品并开放足够的佩戴位')
      return
    }
    if(sameOutfit(plan.ids,c.worn)){toast('当前已是这套佩戴方案');return}
    const label=k==='pair'?STAR_SIGNS[i][0]:strategies[i]+'优先'
    showDialog(label,proposal(c,plan),[['取消','dark'],['确认佩戴','',()=>wear(plan.ids,'已佩戴')]])
  }
}

// 触摸左右翻页。原画用轻微的视差响应拖动，真正翻页后重置，减弱动效下仅切换内容。
export function bindMuseum(layer){
  let start
  const page=()=>layer.querySelector('.ms-turn')
  function turn(view,back){
    view.querySelector(back?'.ms-prev':'.ms-next')?.click()
  }
  layer.addEventListener('pointerdown',e=>{
    const view=e.target.closest('.ms-turn')
    if(!view||!e.isPrimary||e.button!==0)return
    start={view,id:e.pointerId,x:e.clientX,y:e.clientY}
    if(e.pointerType==='touch')view.addEventListener('touchmove',guardFling,{passive:false})
    e.target.setPointerCapture(e.pointerId)
  })
  // 浏览器把快速横翻认作惯性滚动时，会吞掉紧接着的一次点击。只接管本次明确横向的手势。
  function guardFling(e){
    if(!start||!e.cancelable||e.touches.length!==1)return
    const t=e.touches[0]
    if(Math.abs(t.clientX-start.x)>Math.abs(t.clientY-start.y)*1.25)e.preventDefault()
  }
  layer.addEventListener('pointermove',e=>{
    if(e.pointerId!==start?.id||start.view.closest('.reduced'))return
    const dx=(e.clientX-start.x)/start.view.clientWidth
    start.view.style.setProperty('--ms-tilt',Math.min(20,Math.max(-20,dx*70))+'deg')
  })
  function end(e){
    if(e.pointerId!==start?.id)return
    const {view,x,y}=start;start=null
    view.removeEventListener('touchmove',guardFling)
    view.style.removeProperty('--ms-tilt')
    if(e.type==='pointercancel'||!view.isConnected)return
    const dx=e.clientX-x
    if(Math.abs(dx)>34&&Math.abs(dx)>Math.abs(e.clientY-y)*1.25)turn(view,dx>0)
  }
  layer.addEventListener('pointercancel',end)
  layer.addEventListener('pointerup',end)
  document.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.defaultPrevented||layer.inert||layer.hidden)return
    const view=page()
    if(!view||view.closest('[inert]'))return
    e.preventDefault()
    turn(view,e.key==='ArrowLeft')
  })
}
