import * as W from '../world.js'
import {DRAGONS,FEATURES,GEAR,ITEMS,TECH,TROOPS} from '../content.js'
import {img,action,fmt,inspectAttrs,svg} from '../ui.js'

const courtSites=[['keep','王城','crown'],['farm','风车农场','mill'],['mine','辉泉','coin']]
const active=(p,list)=>list[p?.tab]?p.tab:0
const tab=(i,current,body,cls,label)=>action('tab:'+i,body,cls+(current===i?' chosen':''),label)
const hint=(s,k,label)=>s.harbor.hints&&!s.harbor.noted.includes(k)?
  action('coach:noted',label+svg('close',13),'ct-hint','知道了，关闭提示'):''
const upgraded=(s,kind,i)=>{
  const copy={...s}
  if(Array.isArray(s[kind])){
    copy[kind]=s[kind].slice()
    copy[kind][i]++
  }else copy[kind]++
  return copy
}
const arrow=()=>'<i class="ct-next">'+svg('right',14)+'</i>'
const metric=(name,now,after,key)=>'<div'+(key?inspectAttrs(key):'')+'><small>'+name+'</small><b>'+fmt(now)+'</b>'+
  (after===undefined||now===after?'':arrow()+'<strong>'+fmt(after)+'</strong>')+'</div>'
const supply=(s,items)=>'<div class="ct-cost">'+Object.entries(items).map(([k,n])=>
  '<span'+inspectAttrs(k)+' class="'+(s.bag[k]<n?'short':'')+'" aria-label="'+ITEMS[k]+'，持有 '+s.bag[k]+'，需要 '+n+'">'+
    img(k,'',ITEMS[k])+'<b data-bag="'+k+'">'+fmt(s.bag[k])+'</b> / '+fmt(n)+'</span>').join('')+'</div>'
const adventure=()=>action('open:adventure',img('compass')+'冒险','ct-adventure','前往冒险')
const atLimit=(s,k,f)=>{
  if(k==='keep')return f.max>=200?'已建成最高级王城':'继续出征或提升领主等级，解锁下一次扩建'
  if(k==='gear'&&f.max>=300||k==='tech'&&f.max>=100||s.keep>=200)return '已达最高等级'
  return '升级王城，提高等级上限'
}
function improve(s,k,i,f,label){
  const maxed=f.lv>=f.max
  return '<div class="ct-bill">'+(maxed?'<span>'+atLimit(s,k,f)+'</span>':supply(s,f.cost))+'</div>'+
    '<div class="ct-confirm">'+(k==='gear'||k==='tech'?adventure():'')+
    action('up:'+k+':'+i,maxed?'已达上限':label,'ct-gold','',maxed||!f.open)+'</div>'
}

function cityMap(s,index){
  const spots=courtSites.map(([kind,name],i)=>{
    const f=W.upgradeInfo(s,kind)
    return tab(i,index,'<b>'+name+'</b><em>Lv.'+f.lv+'</em>'+(f.available?svg('arrow',13):''),
      'ct-site '+kind,'查看'+name+'，等级 '+f.lv)
  }).join('')
  return '<div class="ct-city"><div class="ct-terrain">'+img('town','ct-town')+spots+
    '<i class="ct-ripple"></i><i class="ct-ripple"></i></div>'+hint(s,'castle','点选王城、农场或辉泉，预览扩建效果')+'</div>'
}

function cityStats(s,next,kind){
  if(kind==='keep')return metric('编制上限',W.teamCap(s),W.teamCap(next))+
    metric('英雄上限',W.heroCap(s),W.heroCap(next))+metric('领主等级',W.level(s))
  const before=W.harvestYield(s,kind),after=W.harvestYield(next,kind)
  return Object.keys(before).map(k=>metric('每次'+ITEMS[k],before[k],after[k],k)).join('')+
    metric('建筑上限',s.keep*3)
}

function cityNav(s){
  const links=[['forge','铁匠铺','hammer'],['research','学院','book'],['auto','管家','auto'],['guild','公会','pass']]
  return '<nav class="ct-routes">'+links.map(([k,name,pic])=>
    action('open:'+k,img(pic)+'<span>'+name+(!W.unlocked(s,k)?'<small>'+svg('lock',10)+W.stageTag(FEATURES[k][0])+'</small>':'')+
    '</span>','ct-route')).join('')+'</nav>'
}

export function castle(s,p){
  const i=active(p,courtSites),[kind,name,pic]=courtSites[i],f=W.upgradeInfo(s,kind)
  const next=f.lv<f.max?upgraded(s,kind):s
  const text=['每级全军基础生命与攻击提升 11.5%','提升农场和伐木场的粮食、木材产量','提升辉泉的辉露产量'][i]
  return {title:'王城',wallet:false,html:
    '<div class="ct ct-castle">'+cityMap(s,i)+'<section class="ct-council">'+
    '<div class="ct-place">'+img(pic)+'<div><b>'+name+'</b><em>Lv.'+f.lv+' / '+f.max+'</em><small>'+text+'</small></div></div>'+
    '<div class="ct-stats">'+cityStats(s,next,kind)+'</div>'+improve(s,kind,0,f,'升级'+name)+cityNav(s)+'</section></div>'}
}

function rack(s,selected,f){
  const slots=GEAR.map(([name,pic],i)=>tab(i,selected,img(pic)+'<small>'+name+'</small><em>Lv.'+s.gear[i]+'</em>',
    'ct-weapon pos'+i,'选择'+name+'，等级 '+s.gear[i])).join('')
  const [name,pic]=GEAR[selected]
  const tier=Math.min(3,Math.floor(f.lv/10))
  return '<div class="ct-smithy heat-'+tier+'">'+hint(s,'forge','点选两侧装备，强化效果全军共享')+
    '<div class="ct-fumes" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>'+
    '<button class="ct-artifact" type="button" data-inspect="gear:'+selected+'" aria-label="'+name+'详情">'+
    '<span class="ct-beam"></span>'+img(pic,'ct-float')+img('anvil'+tier,'ct-anvil')+'</button>'+slots+'</div>'
}

function title(kind,i,f,list){
  return '<button type="button" class="ct-title" data-inspect="'+kind+':'+i+'"><b>'+list[i][0]+'</b><em>Lv.'+f.lv+
    ' / '+f.max+'</em>'+svg('right',16)+'</button>'
}
const track=f=>'<div class="ct-track" aria-hidden="true"><i style="width:'+(f.lv*100/f.max)+'%"></i></div>'

export function forge(s,p){
  const i=active(p,GEAR),f=W.upgradeInfo(s,'gear',i)
  const power=W.force(s),after=f.lv<f.max?W.force(upgraded(s,'gear',i)):power
  return {title:'王家铁匠铺',wallet:false,html:
    '<div class="ct ct-forge">'+rack(s,i,f)+'<section class="ct-workbench">'+title('gear',i,f,GEAR)+
    '<div class="ct-readout"><span>'+(f.lv<f.max?'下一级　'+f.desc:GEAR[i][2]+'已强化')+'</span>'+track(f)+
    '<div class="ct-stats">'+metric('出战战力',power,after)+'</div></div>'+
    '<p>精铁可从主线、扫荡与无尽之塔获得</p>'+improve(s,'gear',i,f,'强化'+GEAR[i][0])+'</section></div>'}
}

function orrery(s,current,f){
  const ring='<svg class="ct-zodiac" viewBox="0 0 300 300" aria-hidden="true" fill="none" stroke="currentColor">'+
    '<circle cx="150" cy="150" r="123"/><circle cx="150" cy="150" r="111" stroke-width="6" stroke-dasharray="1 9"/>'+
    '<circle cx="150" cy="150" r="98"/><path d="M150 31L269 150L150 269L31 150ZM31 150H269M150 31V269"/>'+
    '<path d="M150 67L190 110L233 150L190 190L150 233L110 190L67 150L110 110ZM91 91H209V209H91Z"/>'+
    '<circle cx="150" cy="150" r="60" stroke-width="3" stroke-dasharray="2 5"/></svg>'
  const nodes=TECH.map(([name,pic],i)=>tab(i,current,img(pic)+'<span>'+name+'<em>Lv.'+s.tech[i]+'</em></span>',
    'ct-discipline pos'+i,'选择'+name+'，等级 '+s.tech[i])).join('')
  return '<div class="ct-hall">'+hint(s,'research','点亮星盘上的学科，查看研究成效')+
    '<div class="ct-orrery">'+ring+'<button type="button" class="ct-book" data-inspect="tech:'+current+'" aria-label="'+
    TECH[current][0]+'详情">'+img('guidebook')+'<small>Lv.'+f.lv+'</small></button>'+nodes+'</div></div>'
}

function report(s,i,f){
  const next=f.lv<f.max?upgraded(s,'tech',i):s
  let subject,stats
  if(i===0||i===3){
    const sample=w=>i===0?W.harvestYield(w):W.prize(w.stage+1,true,w.tech[3])
    const a=sample(s),b=sample(next)
    subject=i===0?'每次普通采集':W.stageTag(s.stage+1)+' 首通基础物资'
    stats=['coin','food','wood'].map(k=>metric(ITEMS[k],a[k],b[k],k)).join('')
  }else{
    const troop=i===1,id=troop?Math.max(0,s.army.findIndex(Boolean)):s.dragon
    const sample=w=>W.fighterStats(W.lineup(w),troop?'u':'d',id)
    const a=sample(s),b=sample(next)
    subject=(troop?TROOPS:DRAGONS)[id].name+' · 属性预览'
    stats=metric('生命',a.hp,b.hp)+metric('攻击',a.atk,b.atk)
  }
  return '<div class="ct-report"><p>'+subject+'</p><div class="ct-stats">'+stats+'</div></div>'
}

export function research(s,p){
  const i=active(p,TECH),f=W.upgradeInfo(s,'tech',i)
  return {title:'星辉学院',wallet:false,html:
    '<div class="ct ct-research">'+orrery(s,i,f)+'<section class="ct-tome">'+title('tech',i,f,TECH)+
    '<p>'+(f.lv<f.max?'下一级　'+f.desc:TECH[i][2]+'已强化')+'</p>'+report(s,i,f)+
    '<small>战术书可从高塔、主线后段与远航终点获得</small>'+improve(s,'tech',i,f,'研究'+TECH[i][0])+'</section></div>'}
}
