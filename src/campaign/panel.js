import {img,action,btn,fmt,loot,rewards,portrait,svg,flex,inspectAttrs} from '../ui.js'
import {stageTag,force,sum,slots,troopCount,unlocked} from '../world.js'
import {FOES,HEROES,TACTICS,DRAGONS} from '../content.js'
import {enemyConfig,weatherId,WEATHER,bossMoves} from '../battle.js'
import {chainControls} from '../harbor/panel.js'
import {chapterView,track,trail,nextLand} from './chart.js'

function pathLayer(points,cleared){
  const paths=trail(points)
  const walked=paths.slice(0,Math.max(0,cleared-1)).join('')
  const now=cleared>0&&cleared<20?paths[cleared-1]:''
  return '<svg class="cp-route" aria-hidden="true" viewBox="0 0 360 300" preserveAspectRatio="none" fill="none" stroke-linecap="round">'+
    '<path stroke="#102736aa" stroke-width="6" d="'+paths.join('')+'"/>'+
    '<path stroke="#ffefc6" stroke-width="2" stroke-dasharray="3 5" d="'+paths.join('')+'"/>'+
    (walked?'<path stroke="#a0ffed" stroke-width="3.5" d="'+walked+'"/>':'')+
    (now?'<path class="cp-wake" stroke="#ffd55b" stroke-width="4" stroke-dasharray="8 7" d="'+now+'"/>':'')+'</svg>'
}
function combatant(i,cls=''){
  const f=FOES[i]
  return '<span'+inspectAttrs('foe:'+i)+' aria-label="查看'+f.name+'详情" class="cp-inspect '+cls+'">'+img(f.pic,'',f.name)+'</span>'
}
function markers(v,points){
  return points.map(([x,y],i)=>{
    const pos=i+1,k=v.base+pos,boss=pos%5===0,selected=k===v.n,current=k===v.next,passed=k<v.next
    const post=['','port'+v.c.id%3,'port4','city','m'+v.c.boss][pos/5]
    const type=passed?'通关':current?'前线':'侦察'
    const label=type+' · '+stageTag(k)+(boss?' '+FOES[v.c.boss].name:'')
    const cls='cp-point'+(boss?' cp-chief':'')+(pos===20?' cp-lord':'')+(passed?' cp-past':current?' cp-now':' cp-future')+(selected?' cp-selected':'')
    return '<div class="cp-stop" style="left:'+x/3.6+'%;top:'+y/3+'%">'+
      action('stage:'+k,(boss?img(post,'cp-guard'):'')+
        '<span class="cp-buoy">'+pos+'</span>'+(passed?svg('check',11):'')+
        (current?img('rally','cp-standard','当前前线'):'')+(selected?'<i class="cp-select-ring"></i>':''),cls,label)+'</div>'
  }).join('')
}
function map(v,tab){
  const {book,c,chapter,cleared,base,st,first}=v
  const pts=track(c.id)
  return '<div class="cp-map cp-'+c.field+(tab?' cp-folded':'')+'">'+img(book[0],'cp-scenery')+
    '<div class="cp-atmos" aria-hidden="true">'+Array.from({length:14},(_,i)=>'<i style="--x:'+(i*41+14)%99+'%;--y:'+(i*37+8)%95+'%;animation-delay:-'+(i*.97)+'s"></i>').join('')+'</div>'+
    '<div class="cp-heading">'+
      action('chapter:-1',svg('left',19),'cp-prev','上一章',base===0)+
      '<div><b>'+c.name+'</b><small>第 '+chapter+' 章　星环 '+st.round+'　'+cleared+' / 20</small></div>'+
      action('chapter:1',svg('right',19),'cp-next','下一章',cleared<20)+'</div>'+
    (tab?'<div class="cp-short">'+action('stage:'+(v.n-1),svg('left',14)+'上一关','','上一关',v.n===1)+
      action('tab:0',img('map')+'回到航图','cp-unfold')+action('stage:'+(v.n+1),'下一关'+svg('right',14),'','下一关',st.pos===20&&cleared<20)+'</div>':
      '<div class="cp-field">'+pathLayer(pts,cleared)+markers(v,pts)+'</div>'+
    '<div class="cp-note">'+img(first?'scribe':'waxseal')+
      (first?'<span>'+stageTag(v.arc.at)+(v.arc.unlocks?' 开放 · ':'　')+v.arc.note+'</span>':
        '<span>'+(cleared===20?'整章收复，下一站 · '+nextLand(chapter):'已通关 · 可重战获取物资')+'</span>')+
    '</div>')+'</div>'
}
function recon(s,v){
  const {n,st,c,first,ahead}=v,config=enemyConfig('story',n),id=weatherId('story',n)
  const [weather,desc]=WEATHER[id]
  const total=Object.values(v.gain).filter(v=>v>0).length
  return '<div class="cp-brief">'+
    '<div class="cp-squad">'+c.foes.map(i=>combatant(i)).join('')+
    '<div><b>'+config.waves+' 波 · '+sum(config.total)+' 敌军</b><small>'+weather+'　限时 '+config.time+' 秒</small></div></div>'+
    '<p>'+desc+(st.boss?'提防'+bossMoves[c.boss-12]+'。':n===1?'点击敌人集火，战败可重试。':'')+'</p>'+
    '<div class="cp-summary">'+action('tab:1','<span>'+(ahead?'预计首胜':first?'首胜物资':'重战物资')+(total>6?'<small>共 '+total+' 种</small>':'')+'</span>'+svg('right',14),'cp-more','查看全部战利品')+
    loot(v.gain)+'</div></div>'
}
function prize(v){
  return '<div class="cp-prizes"><b>'+(v.ahead?'攻至本关后 · 首胜':v.first?'首次通关':'重战')+'战利品</b>'+
    rewards(v.gain)+
    '<p>'+(v.first?'首胜还可自动锻造一次。':'重战不推进航线。')+'点物品可查用途和来源。</p></div>'
}
function squad(s,v){
  return '<div class="cp-muster">'+
    '<div class="cp-force">'+Array.from({length:slots(s)},(_,i)=>{
      const h=s.team[i]
      if(h==null)return action('open:heroes',svg('plus',19),'cp-vacancy','添加英雄')
      return action('hero:'+h,portrait(h)+'<small>Lv.'+s.heroes[h]+'</small>','','查看'+HEROES[h].name)
    }).join('')+
    (unlocked(s,'dragon')?action('open:dragon',img(DRAGONS[s.dragon].pic)+'<small>Lv.'+s.dragons[s.dragon]+'</small>','','查看巨龙'):'')+
    '<div><b>'+img('swords')+' '+fmt(force(s))+'</b><small>'+TACTICS[s.formation][0]+' · '+troopCount(s)+' 名士兵</small></div></div>'+
    '<div class="cp-manage">'+btn('open:heroes','编排英雄','blue sm')+btn('open:army:2','调整阵型','blue sm')+btn('open:army','整备军团','sm')+'</div>'+
    (v.n!==v.next?'<p>连续出征从前线开始，重战只打当前关卡。</p>':'')+
    chainControls(s)+'</div>'
}
function logbook(v){
  return '<div class="cp-journal"><b>'+img('guidebook')+v.book[1]+action('open:pilot:1','航海日志'+svg('right',13),'cp-ledger')+'</b>'+
    v.entries.map(({copy,stage,open},i)=>'<div class="cp-entry'+(open?' inked':'')+'"><small>'+(i?stageTag(stage):'抵达')+'</small>'+
      '<p>'+(open?copy:svg('lock',13)+' 夺下据点，续写航志')+'</p></div>').join('')+'</div>'
}
export function story(s,p={}){
  const v=chapterView(s,p),{st,c,n,next,ahead,first}=v
  const tab=[0,1,2,3].includes(p.tab)?p.tab:0
  const data=tab===3?logbook(v):tab===2?squad(s,v):tab===1?prize(v):recon(s,v)
  const foe=FOES[st.boss?c.boss:c.foes[0]]
  const backdrops=[v.book[0],'cargoRoom','musterhall','atlasRoom']
  const signs=['swords','chest','regiment','guidebook']
  const title=st.elite?'章节决战':st.boss?'首领战':st.name
  const caption=st.boss?foe.name:WEATHER[weatherId('story',n)][0]
  return {title:'远征航图',wallet:false,html:
    map(v,tab)+'<section class="cp-orders cp-view-'+tab+' cp-tone-'+c.field+'">'+img(backdrops[tab],'cp-backcloth')+
      '<div class="cp-title">'+combatant(foe.id,'cp-face')+'<div><b>'+st.tag+'　'+title+'</b><small>'+caption+' · '+v.sealText+'</small></div>'+
      (next!==n?action('stage:'+next,img('rally')+'回前线','cp-locate'):action('tab:2',img('swords')+fmt(force(s))+svg('right',13),'cp-locate','查看出战阵容'))+'</div>'+
      '<nav class="cp-tabs">'+['军情','战利品','整军','航志'].map((t,i)=>action('tab:'+i,img(signs[i])+t,tab===i?'current':'',t)).join('')+'</nav>'+
      data+'</section>',
    foot:flex(btn('open:sweep',img('feather')+' 扫荡','blue',!s.stage)+
       (ahead?btn('stage:'+next,img('rally')+' 回到 '+stageTag(next),'big grow shine'):
       btn('fight:story:'+n,img('swords')+' '+(first?'出征 ':'重战 ')+st.tag,'big shine grow')))}
}
