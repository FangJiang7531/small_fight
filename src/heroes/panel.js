import {prefersQuiet} from '../quiet.js'
import * as W from '../world.js'
import {bindRehearsal} from './rehearsal.js'
import {HEROES,HERO_QUALITY,DRAGONS,TACTICS,ITEMS} from '../content.js'
import {QUALITY} from '../chronicle.js'
import {img,action,svg,inspectAttrs,fmt} from '../ui.js'
import {rankGlyph,jewelTrail} from '../rank-art.js'

// 阵容与个人画卷共用英雄的主题色，品质独立按纹章显示。
const tones = [
  ['#83d4ff','#13305c'], ['#a2efbd','#103b31'], ['#e2a6ff','#402252'],
  ['#ffb972','#5e2e1a'], ['#ffe8ae','#3a465b'], ['#ffa492','#4a2332'],
  ['#ff9f74','#59212a'], ['#93eeff','#113963'], ['#ffdb83','#243e63']
]
const theme=i=>'style="--hs-spark:'+tones[i][0]+';--hs-dusk:'+tones[i][1]+'"'
const grade=i=>rankGlyph(HERO_QUALITY[i])+QUALITY[HERO_QUALITY[i]][0]
const hint=(s,k,label)=>s.harbor.hints&&!s.harbor.noted.includes(k)?
  action('coach:noted',label+svg('close',13),'hs-hint','知道了，关闭提示'):''
const stamp=i=>img('tale'+i,'hs-paint',HEROES[i].name)
const available=(s,id)=>s.heroes[id]||s.stage>=HEROES[id].gate

function lineup(s){
  const candidate=HEROES.find(h=>s.heroes[h.id]&&!s.team.includes(h.id))||
    HEROES.find(h=>!s.heroes[h.id]&&available(s,h.id))||HEROES.find(h=>!s.heroes[h.id])
  const party=W.arr(W.slots(s),slot=>{
    const id=s.team[slot]
    return id===undefined?
      action('open:hero:0:'+candidate.id,svg('plus')+'<small>选人</small>','hs-slot empty','挑选上阵英雄'):
      action('line:'+id,stamp(id)+'<small>Lv.'+s.heroes[id]+'</small>','hs-slot','下阵 '+HEROES[id].name)
  }).join('')
  const dragon=W.unlocked(s,'dragon')?action('open:dragon',img(DRAGONS[s.dragon].pic)+
    '<small>Lv.'+s.dragons[s.dragon]+'</small>','hs-slot dragon','飞龙 '+DRAGONS[s.dragon].name):''
  return '<div class="hs-team">'+party+dragon+'<div class="hs-force"><b>'+img('swords')+fmt(W.force(s))+
    '</b><small>'+TACTICS[s.formation][0]+' · '+W.troopCount(s)+' 兵</small></div></div>'
}

function card(s,h){
  const i=h.id,lv=s.heroes[i],on=s.team.includes(i),locked=!available(s,i)
  const label=lv?'Lv.'+lv:locked?svg('lock',12)+W.stageTag(h.gate):'可招募'
  return action('hero:'+i,'<span class="hs-print" style="--hs-index:'+i+'">'+stamp(i)+jewelTrail(HERO_QUALITY[i])+
    '<em>'+label+'</em>'+(on?'<i>'+svg('check',14)+'上阵</i>':'')+
    '<span class="hs-card-name"><small>'+grade(i)+' · '+h.role+'</small><b>'+h.name+'</b>'+
    (lv?'<strong>★ '+s.stars[i]+'</strong>':'<strong>'+img('ticket')+h.cost+'</strong>')+'</span></span>',
    'hs-card rarity-'+HERO_QUALITY[i]+(on?' selected':'')+(locked?' gated':lv?'':' ready'))
}

export function heroes(s){
  const count=s.heroes.filter(Boolean).length
  const link=(act,pic,label)=>action('open:'+act,img(pic)+'<span>'+label+'</span>','hs-link')
  return {title:'英雄名册',wallet:false,html:
    '<div class="hs-roster">'+lineup(s)+
    '<div class="hs-register"><b>已集结 '+count+' / '+HEROES.length+'</b>'+
    action('resource:ticket',img('ticket')+ITEMS.ticket+' <strong data-bag="ticket">'+fmt(s.bag.ticket)+'</strong>'+svg('right',12),'hs-token')+'</div>'+
    '<div class="hs-cards">'+HEROES.map(h=>card(s,h)).join('')+'</div>'+
    (hint(s,'heroes','点画卷查看英雄，点队伍头像下阵')||
      '<div class="hs-tip">'+(W.slots(s)<3?'通关 1-4 开放第三个上阵位置':'点上方头像可下阵')+'</div>')+
    '<div class="hs-links">'+link('links','cre0','英雄羁绊')+link('dispatch','mailship','飞艇派遣')+link('shop:3','ticket','兑换铺')+'</div></div>'}
}

function portrait(s,h){
  const i=h.id,lv=s.heroes[i],prev=(i+HEROES.length-1)%HEROES.length,next=(i+1)%HEROES.length
  return '<div class="hs-stage"><div class="hs-scene">'+stamp(i)+
    '<div class="hs-motes" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div></div>'+
    '<div class="hs-id rarity-'+HERO_QUALITY[i]+'"><span>'+grade(i)+' · '+h.role+'</span>'+
    '<small>'+h.title+'</small><b>'+h.name+'</b><em>'+(lv?'Lv.'+lv+(s.team.includes(i)?'　出战中':''):'未招募')+'</em></div>'+
    action('hero:'+prev,svg('left'),'hs-arrow prev','前一位英雄')+
    action('hero:'+next,svg('right'),'hs-arrow next','后一位英雄')+
    '<div class="hs-tools">'+(prefersQuiet(s)?'':action('heroPlay:'+i,svg('play',14)+'演出','hs-tool','观看'+h.name+'的登场演出'))+
    action('art:'+i,img(h.pic)+'赏画','hs-tool','欣赏'+h.name+'立绘')+'</div></div>'
}

function skill(h){
  const i=h.id
  return '<div class="hs-skill">'+
    '<button type="button" class="hs-emblem" data-hs-cast="'+i+'" aria-expanded="false" aria-label="试招 '+h.skill+'">'+
    img(h.icon)+'<i></i><small>'+svg('play',10)+' 试招</small></button>'+
    '<button type="button" class="hs-inspect" data-inspect="hero:'+i+'" aria-label="技能详情 '+h.skill+'">'+
    '<span class="hs-spell"><b>'+h.skill+'</b><em>冷却 '+h.cd+' 秒</em><small>'+h.desc+'</small></span>'+svg('right',15)+'</button></div>'
}

function attributes(s,h,plan){
  const i=h.id,p=W.lineup(s)
  p.heroes[i] ||= 1
  const now=W.fighterStats(p,'h',i)
  if(plan)p[plan][i]++
  const after=plan?W.fighterStats(p,'h',i):now
  const stat=(label,value,delta)=>'<div><small>'+label+(delta?'<em>+'+fmt(delta)+'</em>':'')+
    '</small><b>'+value+'</b></div>'
  return '<div class="hs-stats">'+stat('生命',fmt(now.hp),after.hp-now.hp)+stat('攻击',fmt(now.atk),after.atk-now.atk)+
    stat('护甲',Math.round(now.armor*100)+'%')+stat('射程',now.range)+'</div>'
}

function materials(s,prices){
  return '<div class="hs-cost">'+Object.entries(prices).map(([k,n])=>
    '<span '+inspectAttrs(k)+' class="'+(s.bag[k]<n?'short':'')+'" aria-label="'+ITEMS[k]+'，持有 '+s.bag[k]+'，需要 '+n+'">'+
    img(k)+'<b data-bag="'+k+'">'+fmt(s.bag[k])+'</b> / '+fmt(n)+'</span>').join('')+'</div>'
}

function growth(s,h,stars){
  const i=h.id,on=s.team.includes(i),plan=stars?'stars':'heroes',f=W.upgradeInfo(s,plan,i)
  const full=f.lv>=f.max,limits=stars?'已升至最高星级':f.max===999?'已升至最高等级':'升级王城可提高等级上限'
  const tab=(n,label)=>action('tab:'+n,label,'hs-tab'+(n===Number(stars)?' chosen':''))
  const line=on?'下阵':s.team.length>=W.slots(s)?'替换上阵':'加入队伍'
  return '<div class="hs-tabs">'+tab(0,'等级　'+s.heroes[i]+' / '+W.heroCap(s))+tab(1,'星阶　'+s.stars[i]+' / 10')+'</div>'+
    attributes(s,h,!full&&plan)+'<div class="hs-need">'+(full?limits:
      '<small>'+(stars?'升星材料':'升级材料')+'</small>'+materials(s,f.cost))+'</div>'+
    '<div class="hs-actions">'+action('line:'+i,line,'hs-btn dark')+
    (!stars?action('up:heroes:'+i+':10','最多升 10 级','hs-btn aqua','',full):'')+
    action('up:'+plan+':'+i,full?'已达上限':stars?'英雄升星':'升 1 级','hs-btn gold','',full)+'</div>'
}

function recruitment(s,h){
  const locked=!available(s,h.id)
  return attributes(s,h)+'<div class="hs-need">'+(locked?
    '<span class="hs-gate">'+svg('lock',15)+'通关 '+W.stageTag(h.gate)+' 开放</span>':'<small>招募所需</small>')+
    materials(s,{ticket:h.cost})+'</div>'+
    '<div class="hs-actions">'+(locked?action('open:story','前往主线 '+svg('right',15),'hs-btn aqua'):
      action('hire:'+h.id,'招募 '+h.name,'hs-btn gold'))+'</div>'
}

export function hero(s,p){
  const i=p.i,h=HEROES[i],lv=s.heroes[i]
  return {title:h.name,wallet:false,html:
    '<div class="hs-detail" '+theme(i)+'>'+portrait(s,h)+'<div class="hs-desk">'+
    hint(s,'hero',lv?'左右滑动画卷切换英雄，选择等级或星阶培养':'左右滑动画卷切换英雄，点材料查看来源')+
    skill(h)+(lv?growth(s,h,p.tab===1):recruitment(s,h))+'</div></div>'}
}

// 原画按整屏绘制。窄屏列表先做一次高质量缩采样，避免盔甲金线和发丝在小图中打闪。
// 直接在画布上绘制，不读回像素或转换成 URL，离线文件模式也能使用。
function thumbnail(e){
  const pic=e.target
  if(!pic.matches('.hs-print img.hs-paint,.hs-slot img.hs-paint'))return
  const ratio=pic.closest('.hs-slot')?2.7:1.65
  const width=Math.ceil(pic.clientWidth*ratio*devicePixelRatio)
  if(width<1||width>=pic.naturalWidth*.82)return
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=Math.round(width*pic.naturalHeight/pic.naturalWidth)
  const context=canvas.getContext('2d')
  if(!context)return
  context.imageSmoothingQuality='high'
  context.drawImage(pic,0,0,canvas.width,canvas.height)
  canvas.className=pic.className
  canvas.setAttribute('role','img')
  canvas.setAttribute('aria-label',pic.alt)
  pic.replaceWith(canvas)
}

// 只在原画区域追踪横向手势，保留面板原生纵向滚动。
export function bindHeroes(layer){
  bindRehearsal(layer)
  layer.addEventListener('load',thumbnail,true)
  let swipe
  layer.addEventListener('pointerdown',e=>{
    const stage=e.target.closest('.hs-stage')
    if(!stage||e.target.closest('button')||!e.isPrimary||e.button!==0)return
    stage.setPointerCapture(e.pointerId)
    swipe={stage,x:e.clientX,y:e.clientY,id:e.pointerId}
  })
  layer.addEventListener('pointermove',e=>{
    if(!swipe||swipe.id!==e.pointerId)return
    const dx=e.clientX-swipe.x
    if(Math.abs(dx)>Math.abs(e.clientY-swipe.y)){
      swipe.stage.classList.add('dragging')
      swipe.stage.style.setProperty('--hs-drag',W.clamp(dx*.35,-68,68)+'px')
    }
  })
  const finish=e=>{
    if(!swipe||swipe.id!==e.pointerId)return
    const {stage,x,y}=swipe,dx=e.clientX-x
    swipe=null
    stage.style.removeProperty('--hs-drag')
    stage.classList.remove('dragging')
    if(e.type==='pointerup'&&Math.abs(dx)>Math.max(34,Math.abs(e.clientY-y)*1.25))
      stage.querySelector(dx<0?'.next':'.prev').click()
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])layer.addEventListener(event,finish)
  layer.addEventListener('click',e=>{
    const arrow=e.target.closest('.hs-arrow')
    if(arrow)layer.style.setProperty('--hs-slide',arrow.classList.contains('prev')?'-12%':'12%')
    const tab=e.target.closest('.hs-tab:not(.chosen)')
    if(tab)layer.dataset.hsTab=tab.dataset.a.split(':')[1]
    else delete layer.dataset.hsTab
  },true)
}
