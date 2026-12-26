import {ITEMS,FEATURES,DAILIES,HEROES} from './content.js'
import {level,force,vip,xpAt,mission,stageTag,unlocked,readyDaily,chestReady,trackLevel,rate,clamp} from './world.js'
export const $=q=>document.querySelector(q)
export const all=q=>[...document.querySelectorAll(q)]
export const asset=(id,sound=false)=>{
  const path=sound?'assets/music/'+id+'.mp3':'assets/art/'+id+'.webp'
  return globalThis.BUNDLED?.[path]||path
}
export const img=(id,cls='',alt='')=>'<img draggable="false" src="'+asset(id)+'" class="art '+cls+'" alt="'+alt+'">'
export const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const fmt=n=>n>=1e8?(n/1e8).toFixed(2)+'亿':n>=1e5?(n/1e4).toFixed(1)+'万':Math.round(n).toLocaleString('en-US')
export const num=n=>Math.round(n).toLocaleString('en-US')
export const stamp=(ms,date=false)=>new Date(ms+28800000).toISOString().slice(date?5:11,16).replace('T',' ')
export const percent=(n,max)=>clamp(n*100/Math.max(max,1),0,100).toFixed(1)+'%'
export const iconPaths={
  settings:'M10 2h4l.7 2.6 2.2 1.3 2.6-.7 2 3.4-1.9 2v2.8l1.9 2-2 3.4-2.6-.7-2.2 1.3L14 22h-4l-.7-2.6-2.2-1.3-2.6.7-2-3.4 1.9-2v-2.8l-1.9-2 2-3.4 2.6.7 2.2-1.3z M15.6 12a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 1 1 7.2 0',
  plus:'M5 12h14M12 5v14',close:'M5 5l14 14M5 19L19 5',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',arrow:'M5 14l7-8 7 8M12 7v14',
  lock:'M7 11V8a5 5 0 0 1 10 0v3 M5 11h14v10H5zM12 15v2',
  check:'M4 12l5 5L20 6',pause:'M7 5v14M17 5v14',play:'M6 4l13 8-13 8z',
  sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  refresh:'M4 10a8 8 0 0 1 14-3l2 3m0-6v6h-6M20 14a8 8 0 0 1-14 3l-2-3m0 6v-6h6',
  chat:'M3 4h18v13H10l-6 4v-4H3zM7 9h10M7 13h6',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0',
  bell:'M4 17v-1l2-2V9a6 6 0 0 1 12 0v5l2 2v1zm6 3q2 2 4 0',
  time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
  book:'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14',
  msg:'M3 5h18v14H3zM3 6l9 7 9-7',info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v6M12 7v.3',
  edit:'M4 15L16 3l5 5L9 20l-6 1zM14 5l5 5M12 21h9',
  copy:'M8 8h12v13H8zM4 16V3h11',
}
export const svg=(id,size=20)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="'+iconPaths[id]+'"/></svg>'
export const action=(act,html,cls='',label='',off=false)=>'<button type="button" class="'+cls+'" data-a="'+act+'"'+(label?' aria-label="'+esc(label)+'"':'')+(off?' disabled':'')+'>'+html+'</button>'
export const btn=(act,html,style='',off=false)=>action(act,html,'btn '+style,'',off)
export const dot=yes=>yes?'<i class="dot"></i>':''
export const pill=(label,cls='')=>'<span class="pill '+cls+'">'+label+'</span>'
export const res=(key,n,cls='')=>'<span class="res '+cls+'" title="'+ITEMS[key]+'">'+img(key,'',ITEMS[key])+'<strong>'+fmt(n)+'</strong></span>'
export const loot=(items,cls='')=>'<div class="loot '+cls+'">'+Object.entries(items||{}).filter(([,n])=>n>0).map(([k,n])=>res(k,n)).join('')+'</div>'
export const cost=(s,items)=>'<div class="loot cost">'+Object.entries(items).map(([k,n])=>res(k,n,s.bag[k]<n?'short':'')).join('')+'</div>'
export const rewards=(items)=>'<div class="reward-grid">'+Object.entries(items||{}).filter(([,n])=>n>0).map(([k,n])=>'<div>'+img(k)+'<strong>'+fmt(n)+'</strong><span>'+ITEMS[k]+'</span></div>').join('')+'</div>'
export const bar=(n,total,label='',cls='')=>'<div class="bar '+cls+'"><i style="width:'+percent(n,total)+'"></i><b>'+label+'</b></div>'
export const flex=(contents,cls='')=>'<div class="flex '+cls+'">'+contents+'</div>'
export const note=(html,cls='')=>'<p class="note '+cls+'">'+html+'</p>'
export const head=(name,more='')=>'<h3>'+name+'<small>'+more+'</small></h3>'
export const box=(html,cls='')=>'<div class="box '+cls+'">'+html+'</div>'
export const row=(pic,title,body,extra='',cls='')=>box(img(pic,'row-pic')+'<div class="grow"><b>'+title+'</b>'+body+'</div>'+extra,'row '+cls)
export const tabs=(names,selected,prefix='tab')=>'<nav class="tabs">'+names.map((t,i)=>action(prefix+':'+i,t,i===selected?'active':'')).join('')+'</nav>'
export const banner=(pic,title,sub='')=>'<div class="banner">'+img(pic)+'<div><b>'+title+'</b><p>'+sub+'</p></div></div>'
export const portrait=(id,cls='')=>'<span class="portrait '+cls+'">'+img('h'+id,'face',HEROES[id].name)+'</span>'
export const lockedText=(s,k)=>unlocked(s,k)?'':'通关 '+stageTag(FEATURES[k][0])+' 开放'
export const gate=(s,k)=>unlocked(s,k)?'':svg('lock',13)+' '+stageTag(FEATURES[k][0])
export const flag=(value)=>value?'<span class="enabled">'+svg('check',16)+' 已开启</span>':''
export const switcher=(act,on)=>action(act,'<i></i>','switch'+(on?' on':''),on?'关闭':'开启')
export const roleColors=['blue','green','purple','purple','orange','orange','orange','gold','gold']
export const onlinePill=online=>pill(online?'同服在线':'本机模式',online?'good':'')
export const badge=(v,label='')=>'<span class="badge">'+(v?svg('check',13):'')+label+'</span>'

export function hud(s){
  const lv=level(s)
  return '<div class="hud">'+action('open:profile',portrait(s.avatar)+'<em>Lv.'+lv+'</em><div class="identity"><b>'+esc(s.name)+'</b><strong id="hud-power">'+img('swords')+fmt(force(s))+'</strong>'+bar(s.xp-xpAt(lv),xpAt(lv+1)-xpAt(lv))+'</div>','profile','领主资料')+
    '<div class="resources">'+['coin','gem','food','wood'].map(k=>action('resource:'+k,img(k)+'<b data-bag="'+k+'">'+fmt(s.bag[k])+'</b><i>'+svg('plus',13)+'</i>','meter',ITEMS[k]+'详情')).join('')+'</div>'+
    action('open:settings',svg('settings',23),'gear','设置')+'</div>'
}
export function home(s,ticker){
  const q=mission(s)
  const hasDaily=DAILIES.some((_,i)=>readyDaily(s,i))||chestReady(s)
  const side=(key,icon,label,red=false)=>action('open:'+key,img(icon)+'<b>'+label+'</b>'+dot(red),'side-btn')
  const sign=(k,pill,title,cls='')=>action('open:'+k,'<div class="nameplate">'+pill+'<b>'+title+'</b>'+(unlocked(s,k)?'':svg('lock',14))+'</div>','building '+k+' '+cls,FEATURES[k][1])
  const dock=(k,pic,label,red)=>action('open:'+k,img(pic)+'<b>'+label+'</b>'+dot(red)+(!unlocked(s,k)?'<em>'+svg('lock',12)+'</em>':''),'dock-btn '+k)
  const robot=s.purchased.includes('auto')
  return img('town','map-bg')+'<div class="sunshine"></div><div class="motes"></div>'+
    action('gather:plain','','terrain','采集资源')+'<div id="hud">'+hud(s)+'</div>'+
    '<aside class="left-tools">'+side('shop','shop','商城',!s.today.free)+side('event','gift','福利',!s.today.login)+side('pass','pass','战令',s.passFree<trackLevel(s))+'</aside>'+
    '<aside class="right-tools">'+side('tasks','quest','任务',q.ready||hasDaily)+side('bag','bag','背包')+side('arena','cup','竞技')+'</aside>'+
    sign('castle','<span>Lv.'+s.keep+'</span>','王城')+sign('army','', '兵营')+sign('dragon','', '龙巢')+
    ['farm','mine'].map((k,i)=>action('gather:'+k,'<span class="collect">'+img(i?'coin':'food')+'<b>采集</b><i></i></span>','resource-zone '+k,i?'金矿采集':'农场采集')).join('')+
    action('gather:wood','','wood-zone','伐木')+
    '<div class="patrol">'+img('u0')+'</div>'+
    '<div class="daily-dock">'+action(q.ready?'claim:mission':'guide',img(q.ready?'chest':'quest')+'<div><small>主线任务</small><b>'+q.name+'</b><span>'+q.current+'/'+q.total+'</span></div><strong>'+(q.ready?'领取':'前往')+'</strong>','mission'+(q.ready?' ready':''))+
    action(robot?'toggle:auto':'open:auto',img('auto')+'<b>'+(robot?s.auto?'采集中':'已暂停':'自动采集')+'</b>'+(!robot?'<em>'+svg('lock',11)+'</em>':''),'robot'+(robot&&s.auto?' working':''))+'</div>'+
    action('open:chat',svg('chat',15)+'<b id="ticker">'+esc(ticker)+'</b>'+svg('right',14),'ticker','消息频道')+
    '<nav class="dock">'+dock('heroes','helm','英雄',s.bag.ticket>0&&HEROES.some(h=>!s.heroes[h.id]&&h.gate<=s.stage&&h.cost<=s.bag.ticket))+dock('army','shield','军团')+
    action('open:story','<i></i>'+img('swords')+'<b>出征</b>','sortie')+
    dock('adventure','map','冒险')+dock('guild','pass','公会')+'</nav>'
}
export function topNumbers(s){
  for(const el of all('[data-bag]'))el.textContent=fmt(s.bag[el.dataset.bag])
}
