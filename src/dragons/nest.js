import {DRAGONS,ITEMS} from '../content.js'
import * as W from '../world.js'
import {AFFINITY,TUNE_RANKS,artOf,dragonBond} from '../dragon-bond.js'
import {skyStars} from '../sky/chart.js'
import {action,img,inspectAttrs,svg,fmt,num} from '../ui.js'

const titles=['赤焰守望者','极光巡游者','花林引路人']
const specialties=['灼烧 · 追击','冻结 · 护盾','净化 · 治疗']
const previewNames=[
  ['火海','流星雨','烈焰追击'],
  ['霜冻','晶壁','冰棱'],
  ['复苏','净化','战歌']
]
export function dragonView(s,id){
  const d=DRAGONS[id],bond=dragonBond(s,id),step=W.upgradeInfo(s,'dragons',id)
  const player=W.lineup(s),level=Math.max(1,s.dragons[id])
  // 沉睡中的巨龙按首级展示。只替换模拟阵容里的龙，保留装备、公会与星图的实际加成。
  const candidate={...player,dragon:id,dragons:player.dragons.slice()}
  candidate.dragons[id]=level
  const stats=W.fighterStats(candidate,'d',id)
  const projected=W.power(candidate)
  const maxed=level>=step.max
  candidate.dragons[id]++
  const next=bond&&!maxed?W.fighterStats(candidate,'d',id):null
  return {id,d,bond,step,stats,projected,next,maxed,change:projected-W.power(player),selected:!!bond&&id===s.dragon}
}
function switches(s,i){
  return '<nav class="dn-friends" aria-label="选择巨龙">'+DRAGONS.map((d,j)=>
    action('tab:'+j,'<i>'+img(d.pic)+(s.dragon===j?'<em>'+svg('check',11)+'</em>':!s.dragons[j]?'<em>'+svg('lock',11)+'</em>':'')+'</i><span>'+d.name+'</span>',
      'dn-friend'+(i===j?' current':''),'切换至'+d.name)).join('')+'</nav>'
}
function vista(s,v){
  const {id,d,bond,step,selected,projected,change}=v
  const state=selected?'出战中':bond?'待命':step.open?'可唤醒':'沉睡中'
  const shift=change&&!selected?'<em class="'+(change<0?'less':'more')+'">'+(change>0?'+':'−')+fmt(Math.abs(change))+'</em>':''
  const motes=W.arr(11,j=>'<i style="--x:'+(j*37%94+3)+'%;--n:'+j+'"></i>').join('')
  return '<div class="dn-vista">'+img('drake'+id,'dn-paint',d.element+'巨龙 · '+d.name)+
    '<div aria-hidden="true" class="dn-motes">'+motes+'</div>'+
    '<div class="dn-title"><div>'+img(d.icon)+titles[id]+'</div><b>'+d.name+'</b><span>'+(bond?'Lv.'+step.lv+'　':'')+state+'</span>'+
    '<small>'+specialties[id]+'</small></div>'+
    action('drakeArt:'+id,svg('book',14)+' 赏画','dn-full','欣赏'+d.name+'立绘')+
    '<div class="dn-deck">'+switches(s,id)+
    '<button type="button" class="dn-try" aria-label="试放当前预览的龙语">'+img(d.icon)+'<b>试放</b></button></div>'+
    '<div class="dn-sample">'+(selected?'军团战力':bond?'出战预估':'首级出战预估')+' <b>'+fmt(projected)+'</b>'+shift+'</div>'+
    '<div class="dn-action" aria-hidden="true"></div></div>'
}
function stats({stats,next}){
  const stat=(label,value,add)=>'<span>'+label+'<b>'+value+'</b>'+(add?'<em>+'+num(add)+'</em>':'')+'</span>'
  return '<div class="dn-traits">'+stat('生命',num(stats.hp),next&&next.hp-stats.hp)+
    stat('攻击',num(stats.atk),next&&next.atk-stats.atk)+stat('护甲',Math.round(stats.armor*100)+'%')+stat('射程',stats.range)+'</div>'
}
function verses(v){
  const {id,bond}=v,actual=bond?.path||0,rank=bond?.rank||0,cap=AFFINITY[rank],xp=bond?.xp||0
  const progress=rank?cap?xp*100/cap:100:0
  const tip=rank?(cap?xp+' / '+cap:'圆满'):'唤醒后开启'
  const meter='<div class="dn-rapport"><b>默契'+(rank?' '+rank+' 级':'')+'</b>'+
    '<span><i style="width:'+progress+'%"></i></span><small>'+tip+'</small>'+
    (bond?action('arts:'+id,'巨龙之语 '+svg('right',13),'dn-book','设置'+v.d.name+'的龙语'):'')+'</div>'
  const picks=TUNE_RANKS.map((need,k)=>{
    const a=artOf(id,k),active=bond&&k===actual
    const state=active?'使用中':!rank&&!k?'唤醒领悟':rank<need?'默契 '+need+' 级':'已领悟'
    return '<button type="button" data-verse="'+k+'" aria-pressed="'+(k===actual)+'" class="dn-glyph" aria-label="试放'+a.skill+'，'+state+'">'+
      '<i>'+img(a.icon)+'</i><span><b>'+a.skill+'</b><small>'+(active?svg('check',11):rank<need?svg('lock',10):'')+state+'</small></span></button>'
  }).join('')
  const info=TUNE_RANKS.map((_,k)=>'<div class="dn-verse" data-skill="'+k+'"'+(k!==actual?' hidden':'')+'>'+
    '<span>'+svg('time',13)+' '+(bond?.cd||11).toFixed(1).replace('.0','')+' 秒</span>'+artOf(id,k).desc+'</div>').join('')
  return '<div class="dn-score">'+meter+'<div class="dn-choices">'+picks+'</div><div class="dn-explain" aria-live="polite">'+info+'</div></div>'
}
function routes(s,i){
  const route=(key,land,pic,name,sub)=>action('open:'+key,img(land,'dn-ground')+img(pic,'dn-guide')+
    '<b>'+name+'</b><small>'+(!W.unlocked(s,key)?svg('lock',11)+' '+W.stageTag(key==='sky'?11:8)+' 解锁':sub)+'</small>','dn-way')
  return '<nav class="dn-routes" aria-label="龙鳞和远征路线">'+
    route('story','meadow','swords','主线战役','胜利获龙鳞')+
    route('raid','ember','m15','首领讨伐','领奖 '+Math.max(0,3-s.today.raids)+'/3 次')+
    route('sky','air'+i,'wing'+(i*3+1),'龙翼巡空',skyStars(s)+' / 108 星')+'</nav>'
}
function lower(s,v){
  const {id,d,bond,step,selected,maxed}=v
  const bill=Object.entries(step.cost).map(([k,n])=>'<span'+inspectAttrs(k)+' aria-label="'+ITEMS[k]+' '+num(n)+' 详情" class="'+
    (n>s.bag[k]?'short':'')+'">'+img(k,'',ITEMS[k])+num(n)+'</span>').join('')
  const hint=!step.open?'通关 '+W.stageTag(d.gate)+' 后可唤醒':maxed?'已达当前上限，升级王城可继续培养':(bond?'提升一级':'唤醒消耗')+bill
  const call=action('activeDragon:'+id,selected?'已出战':'选择出战','dn-deploy','',!bond||selected)
  const grow=maxed?action('open:castle','前往王城','dn-grow'):
    action('up:dragons:'+id,step.open?(bond?'升至 Lv.'+(step.lv+1):'唤醒'+d.name):'尚未开放','dn-grow','',!step.open)
  return '<div class="dn-price">'+hint+'</div><div class="dn-footer">'+call+grow+'</div>'
}
export function dragon(s,p){
  const i=DRAGONS[p.tab]?p.tab:0,v=dragonView(s,i)
  const coach=!i&&s.harbor.hints&&!s.harbor.noted.includes('dragon')?
    '<aside class="dn-coach">'+img('pico')+'<span>点招式可试放龙语。带它出战，首胜能提升默契。</span>'+action('coach:noted','明白')+'</aside>':''
  const html='<div class="dn-roost" data-dragon="'+i+'">'+vista(s,v)+stats(v)+
    '<div class="dn-cave">'+verses(v)+coach+routes(s,i)+'</div></div>'
  return {title:'龙巢',wallet:['scale','coin','gem'],html,foot:lower(s,v)}
}

// 只在当前弹层演示招式。出战龙和已选龙语始终由 activeDragon / tune 更新。
function preview(roost,k){
  const id=Number(roost.dataset.dragon),art=artOf(id,k)
  const button=roost.querySelector('.dn-try')
  button.querySelector('img').src=roost.querySelector('[data-verse="'+k+'"] img').src
  button.setAttribute('aria-label','试放'+art.skill)
  for(const b of roost.querySelectorAll('[data-verse]'))b.setAttribute('aria-pressed',String(+b.dataset.verse===k))
  for(const card of roost.querySelectorAll('[data-skill]'))card.hidden=+card.dataset.skill!==k
  const fx=roost.querySelector('.dn-action')
  const reduced=!!roost.closest('.reduced')||matchMedia('(prefers-reduced-motion:reduce)').matches
  const sparks=reduced?'':W.arr(16,j=>'<i style="--n:'+j+';--x:'+(4+j*31%94)+'%;--a:'+(j*22.5)+'deg;--wait:'+(j*43%290)+'ms"></i>').join('')
  fx.dataset.tune=k
  fx.innerHTML='<div class="dn-cast">'+sparks+'<strong>'+img(art.icon)+'<span><small>试放 · '+previewNames[id][k]+'</small>'+art.skill+'</span></strong></div>'
  const cast=fx.firstElementChild
  cast.addEventListener('animationend',e=>{if(e.target===cast)cast.remove()})
  setTimeout(()=>cast.remove(),1700)
}
export function bindNest(layer){
  let touch
  layer.addEventListener('pointerdown',e=>{
    const hero=e.target.closest('.dn-vista')
    touch=hero&&e.isPrimary&&!e.target.closest('button')?{hero,x:e.clientX,y:e.clientY,id:e.pointerId}:null
  })
  layer.addEventListener('pointercancel',()=>{touch=null})
  layer.addEventListener('pointerup',e=>{
    if(!touch||touch.id!==e.pointerId)return
    const {hero,x,y}=touch,dx=e.clientX-x
    touch=null
    if(!hero.isConnected||Math.abs(dx)<36||Math.abs(dx)<Math.abs(e.clientY-y)*1.5)return
    const i=Number(hero.closest('.dn-roost').dataset.dragon)
    const next=(i+(dx>0?-1:1)+DRAGONS.length)%DRAGONS.length
    hero.querySelector('[data-a="tab:'+next+'"]')?.click()
  })
  layer.addEventListener('click',e=>{
    const key=e.target.closest('.dn-glyph,.dn-try')
    if(!key)return
    const roost=key.closest('.dn-roost')
    const k=key.dataset.verse??roost.querySelector('[aria-pressed=true]').dataset.verse
    preview(roost,Number(k))
  })
}
