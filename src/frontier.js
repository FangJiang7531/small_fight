import {prefersQuiet} from './quiet.js'
import {coachHome} from './harbor/coach.js'
import {dailyLight} from './harbor/journal.js'
import {kilnPic,liveFire,shopLevel} from './harbor/panel.js'
import {fireTimer,patrolPrize} from './harbor/progress.js'
import {backdropName,collectionTitle} from './collection.js'
import {img,esc,svg,action,portrait,fmt,dot,bar} from './ui.js'
import * as W from './world.js'
import {HEROES,FOES,TROOPS} from './content.js'
import {rankGlyph,jewelTrail} from './rank-art.js'
import {SLOTS,QUALITY,rankOf,slotTitle,armorArt,nextForge} from './chronicle.js'
export function topBar(s){
  const level=W.level(s)
  const person=portrait(s.avatar)+'<span class="front-lv">'+level+'</span><div class="pilot"><b>'+esc(s.name)+'</b><strong id="hud-power">'+img('swords')+fmt(W.force(s))+'</strong></div>'
  const counters=['coin','gem'].map(k=>action('resource:'+k,img(k)+'<b data-bag="'+k+'">'+fmt(s.bag[k])+'</b>'+svg('plus',13),'currency',k==='coin'?'辉露详情':'星珀详情')).join('')
  return action('open:profile',person,'pilot-btn'+(collectionTitle(s)==='天穹执印者'?' crowned':''),'领主资料')+'<div class="wealth">'+counters+'</div>'+action('open:menu',svg('menu',21),'hud-menu','全部功能')
}
export function gearStrip(s){
  const c=s.chronicle
  return SLOTS.map((v,i)=>{
    const lv=c.armor[i],r=rankOf(lv)
    return action('open:kit:0:'+i,img(armorArt(r,i))+(r?rankGlyph(r):'')+jewelTrail(r)+'<b>Lv.'+lv+'</b><i></i>','equip-tile rarity-'+r,QUALITY[r][0]+slotTitle(s,i)+' 等级'+lv)
  }).join('')
}
export function forgeMeter(s){
  const c=s.chronicle,next=nextForge(s)
  return '<span>'+img(next.pic)+(next.promote?'升阶':next.recycle?'回收':'下一件')+' · '+next.title+'</span>'+bar(c.progress,5,'','blue')+'<span>'+c.progress+'/5</span>'
}
export function frontier(s,ticker){
  const c=s.chronicle,q=W.mission(s),st=W.stageInfo(s.stage+1)
  const buttons=(k,pic,name,prompt=false)=>action('open:'+k,img(pic)+dot(prompt)+'<b>'+name+'</b>','edge-icon')
  const task=action(q.ready?'claim:mission':'guide','<i>'+svg(q.ready?'check':'flag',16)+'</i><div><small>主线</small><b>'+q.name+'</b><span>'+q.current+'/'+q.total+'</span><u class="mission-level" aria-hidden="true" style="--rate:'+Math.min(100,100*q.current/Math.max(1,q.total))+'%"></u></div><strong>'+(q.ready?'领取':'前往')+'</strong>','mission'+(q.ready?' ready':''))
  const nav=(k,pic,name,notice=false)=>action('open:'+k,img(pic)+'<b>'+name+'</b>'+dot(notice),'port-link')
  return '<div class="frontier">'+
    '<div class="vista'+(s.harbor.hints&&s.mission<15?' with-guide':'')+'">'+img(backdropName(s),'vista-img')+'<div class="vista-wash"></div><div class="motes"></div>'+
    '<div class="watch" aria-hidden="true"><div class="heroes-line"></div><div class="opposition"></div><div class="combat-fx"></div></div>'+
    action('gather:plain','','terrain','点击攻击并采集，每次消耗 1 炉火')+
    '<div class="top-strip" id="hud">'+topBar(s)+'</div>'+
    '<div class="destination">'+action('open:story','<b>'+st.chapter.name+'</b><small>'+st.tag+'</small>'+svg('right',13),'chapter-btn','主线地图')+'</div>'+
    '<div class="flank left">'+buttons('shop','mailship','商会',!s.today.free)+buttons('event','parcel','庆典',!s.today.login)+buttons('pilot','lantern1','灯树',dailyLight(s))+'</div>'+
    '<div class="flank right">'+buttons('vault','journal','典藏',c.marks||c.edicts)+buttons('tasks','scroll','委托',q.ready||W.chestReady(s))+buttons('museum','cre8','藏馆')+'</div>'+coachHome(s)+
    '<div class="trail"><div class="patrol-name"><i></i> 巡守　<span id="foe-count">'+fmt(c.foes)+'</span></div>'+
    action('fight:story',img('swords')+'<strong>'+(st.boss?'讨伐首领':'出征')+'</strong><small>'+st.tag+'</small>','challenge','挑战关卡 '+st.tag)+'</div></div>'+
    '<div class="console"><div class="quest-strip">'+task+action('open:chat',img('finch'),'chat-short','世界频道')+'</div>'+
    '<div class="bench"><div class="gear-strip">'+gearStrip(s)+'</div>'+
    action('open:kit',forgeMeter(s),'forge-progress','星铸进度')+
    '<div class="kiln-halo"></div>'+action('gather:plain',img(kilnPic(s),'bench-forge')+
      '<span class="smelt-word">'+(s.bag.firepot?'采集锻造':'补充炉火')+'</span><i class="press-flare"></i><small class="heat-cost">'+img('firepot')+'−1</small>','forge-btn'+(!s.bag.firepot?' cold':''),'采集锻造，每次消耗 1 炉火').replace('<button','<button data-level="'+shopLevel(s)+'"')+
    action('open:furnace',img('firepot')+'<span>'+liveFire(s)+'</span><time data-flame>'+fireTimer(s)+'</time>'+svg('plus',13),'fire-gauge','炉火补给与恢复')+
    action('open:auto',img('automill')+'<b>管家</b>','satellite turn-key'+(s.auto?' working':''))+
    (s.purchased.includes('auto')?action('toggle:auto',svg(s.auto?'pause':'play',14),'toggle-mill',s.auto?'暂停领地生产':'恢复领地生产'):'')+
    action('open:bag',img('satchel')+'<b>背包</b>','satellite pack-spot')+'</div>'+
    action('open:chat','<em>频道</em><span id="ticker">'+esc(ticker)+'</span>'+svg('right',13),'ticker','查看消息')+
    '<div class="port">'+nav('realm','mill','领地')+nav('heroes','visor','英雄',HEROES.some(h=>h.gate<=s.stage&&!s.heroes[h.id]&&s.bag.ticket>=h.cost))+
    action('open:army',img('regiment')+'<b>军团</b>','port-link command')+nav('adventure','dial','冒险')+nav('guild','ensign','公会')+'</div></div></div>'
}

const actor=(pic,x,y,w,cls)=>'<span class="actor '+cls+'" style="--x:'+x+'%;--y:'+y+'%;--size:'+w+'%">'+img(pic)+'</span>'
// 轻量前线遭遇。敌人有独立生命与攻击间隔，主动采集也能补刀。完整关卡由 Battle 运行。
export function createPatrol(state,onKill){
  let root,fx,enemy,party,info,step=0,next=0,tick=0,damage=0,hp=0,max=0,id=0,el,reduced=false
  function populate(){
    const s=state()
    reduced=prefersQuiet(s)
    const heroes=s.team.slice(0,3),troops=s.army.flatMap((n,i)=>n?[i]:[])
    let view=''
    if(troops.length)view+=actor('u'+troops[0],13.2,71.2,13,'back')
    if(troops.length>1)view+=actor('u'+troops[1],23,68.4,12,'back')
    if(heroes[1]!=null)view+=actor('h'+heroes[1],21,74.7,18,'back')
    if(heroes[2]!=null)view+=actor('h'+heroes[2],10.5,76.6,16.3,'back')
    if(s.stage>=5)view+=actor('u'+(6+s.dragon),25.5,58,14,'companion')
    party.innerHTML=view+actor('h'+heroes[0],35.5,75.8,23.5,'leader')
    damage=Math.max(12,Math.round(W.force(s)/92))
  }
  function spawn(){
    for(const a of enemy.getAnimations())a.cancel()
    const s=state(),st=W.stageInfo(s.stage+1),n=s.chronicle.foes
    const chief=(n+1)%8===0
    id=chief?st.chapter.boss:st.chapter.foes[(n+s.stage)%st.chapter.foes.length]
    const hpBase=(112+20*s.stage+3*Math.sqrt(s.stage))*(chief?2.2:1)*FOES[id].hp/(chief?9:1)
    max=Math.max(34,Math.round(hpBase));hp=max
    const second=st.chapter.foes[(n+1)%st.chapter.foes.length]
    enemy.innerHTML=(chief?'':actor('m'+second,87,70.6,13.5,'back')+actor('m'+id,82,76,14,'back'))+
      actor('m'+id,68,74.7,chief?24:19.8,'hostile')+
      '<div class="foe-badge">'+(chief?'<span>精英 · '+FOES[id].name+'</span>':'')+'<div><i></i></div></div>'
    el=enemy.querySelector('.hostile')
    info=enemy.querySelector('.foe-badge i')
    if(!reduced)enemy.animate([{translate:'30px 0',opacity:0},{translate:'0 0',opacity:1}],{duration:420,easing:'ease-out'})
  }
  function flash(cls,html,x,y){
    if(reduced||fx.childElementCount>10)return
    const b=document.createElement('div');b.className='watch-'+cls;b.style.cssText='left:'+x+'%;top:'+y+'%';b.innerHTML=html
    fx.appendChild(b);b.onanimationend=()=>b.remove()
    setTimeout(()=>b.remove(),1000)
  }
  function slash(manual){
    if(!hp||!root?.isConnected)return
    const s=state(),crit=(++step%4===0),n=Math.round(damage*(manual?1.55:1)*(crit?1.68:1))
    hp=Math.max(0,hp-n)
    if(!reduced){
      party.querySelector('.leader').animate([{translate:'0 0'},{translate:'13% -3%',rotate:'5deg',offset:.43},{translate:'0 0'}],{duration:240,easing:'ease-out'})
      el.animate([{filter:'brightness(1.7)',translate:'5% 0'},{filter:'brightness(1)',translate:'0 0'}],{duration:200})
      flash('slash','',57,65)
      flash('hit'+(crit?' critical':''),fmt(n),62+Math.random()*12,53.8+Math.random()*5)
    }
    info.style.width=hp/max*100+'%'
    if(hp)return
    enemy.querySelector('.foe-badge').style.opacity='0'
    if(!reduced)enemy.animate([{opacity:1},{translate:'1.4em -.6em',opacity:0}],{duration:430,fill:'forwards'})
    next=performance.now()+650
    s.chronicle.foes++
    const award=patrolPrize(s)
    if(award){
      W.award(s,award)
      flash('loot',img(award.ore?'firepot':'coin')+'+'+(award.firepot||award.coin),72,68)
    }
    onKill()
  }
  function reset(){
    root=document.querySelector('#home .watch')
    if(!root)return
    party=root.querySelector('.heroes-line');enemy=root.querySelector('.opposition');fx=root.querySelector('.combat-fx')
    populate()
    const keep=hp,prevMax=max
    spawn()
    if(keep&&prevMax===max){hp=keep;info.style.width=hp/max*100+'%'}
    tick=performance.now()+1100
  }
  setInterval(()=>{
    const time=performance.now()
    if(!root?.isConnected||document.hidden||document.querySelector('#home').hidden||!document.querySelector('#layer').hidden||!document.querySelector('#popup').hidden)return
    if(!hp&&time>=next){spawn();tick=time+760}
    if(hp&&time>=tick){slash(false);tick=time+990}
  },80)
  return {reset,attack:()=>slash(true),refresh:()=>{if(root?.isConnected)populate()}}
}
