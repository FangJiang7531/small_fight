import {HEROES} from '../content.js'
import {prefersQuiet} from '../quiet.js'
import {img,svg,rewards,num} from '../ui.js'
import {dragonName} from './panel.js'
import {W,H,FPS,ARTS,artPic,artTitle,evolved,levelMarks,goals} from './book.js'
import {PICK,DODGE,NOVA,MOVE,hintArts,seconds} from './run.js'
import {remember,settleWatch} from './progress.js'
import {watchField} from './paint.js'

const call=(key,html,cls='',title='')=>'<button type="button" data-wn="'+key+'" class="'+cls+'"'+(title?' aria-label="'+title+'"':'')+'>'+html+'</button>'
const gauge=c=>'<i class="'+c+'"><u></u></i>'
function layout(b){
  const name=dragonName(b.dragon),m=b.m
  return '<section class="wn-battle" style="--light:'+m.ward.color+'">'+
    '<header>'+call('pause',svg('pause',22),'wn-pause','暂停巡夜')+
    '<div><b>'+m.name+'</b><small class="wn-clock"></small></div><div class="wn-tally"><b>0</b><small>击退</small></div>'+
    call('automatic','手动','wn-automatic','切换自动释放大招')+'</header>'+
    '<div class="wn-progress"><span></span>'+gauge('wn-track')+'</div>'+
    '<div class="wn-plane">'+img(m.art,'wn-portrait')+
    '<canvas role="img" aria-label="巡夜战场。按住滑动走位，英雄自动攻击。"></canvas>'+
    '<div class="wn-string"></div><div class="wn-chain"></div><div class="wn-note" role="status"></div><div class="wn-bloom" role="status"></div></div>'+
    '<footer><div class="wn-squad"><div>'+img('h'+b.pilot)+'<div><b>'+HEROES[b.pilot].name+'</b><small></small>'+gauge('wn-life')+
    '<em></em>'+gauge('wn-exp')+'</div></div><nav aria-label="已学武技"></nav></div>'+
    call('dash',img('watchArt7')+'<span>冲刺</span>','wn-cast wn-dash','冲刺')+
    call('nova',img(b.dragon<0?'watchArt6':'u'+(b.dragon+6))+'<strong></strong><span>'+name+'</span>','wn-cast wn-nova',name)+'</footer>'+
    '<div class="wn-shade" role="dialog" aria-modal="true" hidden></div></section>'
}
function choices(b){
  const cards=hintArts(b).map(({i,skill,lv,next})=>{
    const plus=next.length,changed=plus&&next[0]===skill
    const badge=plus?'进阶':lv?'强化':'新学'
    const icon='watchArt'+(changed?8+i:i)
    return call('learn:'+i,img(icon,'wn-echo')+img(icon,'wn-icon')+
      '<div><b>'+skill.name+'</b><em>'+badge+' · '+['I','II','III'][lv]+'</em></div>'+
      '<small>'+skill.notes[lv]+'</small>'+
      (plus?'<strong>'+next.map(x=>x.ascend).join('、')+'</strong>':
      skill.ascend?'<span>'+(!b.arts[skill.need]?'搭配 '+ARTS[skill.need].name:'升至 III 进阶')+'</span>':'<span>辅助武技</span>'),
      'wn-option ink'+i+(plus?' evolved':''),'学习'+skill.name+' '+(lv+1)+'级')
  }).join('')
  return '<h2>点亮武技</h2><p>第 '+(b.level+1)+' 次升阶　·　选一门带入战场</p><div class="wn-picks">'+cards+'</div>'+
    '<p class="wn-fine">飞剑、星链、霜潮和落焰升至 III，再学会搭配武技即可进阶。</p>'+
    call('shelter','保存离开','wn-stay')
}
function dock(b,report){
  const m=b.m,passed=b.stage==='won'
  const milestones=goals(m).map((name,i)=>'<div class="'+(b.stars&(1<<i)?'earned':'')+'"><i>★</i><b>'+name+'</b>'+
    '<small>'+(report.earned&(1<<i)?'新获得':b.stars&(1<<i)?'已取得':'未达成')+'</small></div>').join('')
  const prizes=Object.keys(report.items).length?rewards(report.items,true):'<p>'+(passed?'这一站的奖励已领过，纪录已保存。':b.hits>m.cap?'红色预警出现时，横向冲刺可短暂免伤。':'试试星链搭配霜潮，减速后用雷击清场。')+'</p>'
  const list=b.damage.map((v,i)=>({v,i})).sort((a,z)=>z.v-a.v).filter(e=>e.v)
  const best=list[0],tag=i=>i===6?dragonName(b.dragon):i===4&&!b.arts[4]?'普通射击':artTitle(b.arts,i)
  return '<article class="wn-heading">'+img('watchTale'+m.zone)+'<h2>'+(passed?'守到破晓':b.reason)+'</h2></article>'+
    '<p>'+m.name+'　·　'+(b.tick/FPS).toFixed(1)+' 秒　'+(report.record?'新纪录':'')+'</p>'+
    '<div class="wn-numbers">'+[b.kills,b.hits,b.record,b.casts].map((v,i)=>'<div><b>'+v+'</b><small>'+['击退','受击','连击','大招'][i]+'</small></div>').join('')+'</div>'+
    (passed?'<div class="wn-decor">'+milestones+'</div>':'')+
    (report.contract?'<strong class="wn-paid">已完成今日值夜</strong>':'')+prizes+
    (best?'<details class="wn-performance"><summary>'+img(best.i===6?'watchArt6':artPic(b.arts,best.i))+
      '主要伤害　'+tag(best.i)+'　'+num(best.v)+'　⌄</summary>'+
      list.map(({i,v})=>'<div><span>'+tag(i)+'</span><i style="--ink:'+(ARTS[i]?.color||'#ffe6a6')+'"><u style="width:'+v*100/best.v+'%"></u></i><b>'+num(v)+'</b></div>').join('')+'</details>':'')+
    '<div class="wn-actions">'+call('leave','回到营地')+call('retry','再试一次',report.next?'':'bright')+
    (report.next?call('next','下一站','bright'):'')+'</div>'
}
const camp=b=>'<h2>暂歇片刻</h2><p>'+b.m.name+'　·　剩余 '+seconds(b)+' 秒</p><div class="wn-tips">'+
  img('h'+b.pilot)+'<div><b>'+HEROES[b.pilot].name+'　·　生命 '+b.p.hp+' / '+b.p.max+'</b>'+
  '<small>击退 '+b.kills+'　受击 '+b.hits+'　最高连击 '+b.record+'</small></div></div>'+
  '<div class="wn-status">'+b.arts.map((n,i)=>n?'<div>'+img(artPic(b.arts,i))+'<b>'+artTitle(b.arts,i)+'　'+['','I','II','III'][n]+'</b>'+
    '<small>'+(evolved(b.arts,i)?ARTS[i].effect:ARTS[i].notes[n-1])+'</small></div>':'').join('')+'</div>'+
  '<p class="wn-fine">按住战场拖动，松开停步。冲刺时短暂免伤。大招会清除飞来的弹幕。</p>'+
  '<div class="wn-actions">'+call('shelter','保存离开')+call('resume','继续巡夜','bright')+'</div>'

export function mountWatch({root,s,b,save,sound,leave}){
  root.innerHTML=layout(b)
  const get=q=>root.querySelector(q),shade=get('.wn-shade'),canvas=get('canvas')
  const low=prefersQuiet(s),field=watchField(canvas,b,low)
  const goAbort=new AbortController()
  const on=(el,type,handler,capture=false)=>el.addEventListener(type,handler,{signal:goAbort.signal,capture})
  const plane=get('.wn-plane'),crest=get('.wn-bloom')
  const pin=get('.wn-note'),chain=get('.wn-chain'),glow=get('.wn-string')
  const status=get('.wn-progress span'),duration=get('.wn-clock'),count=get('.wn-tally b')
  const life=get('.wn-life u'),exp=get('.wn-exp u'),track=get('.wn-track u')
  const dash=get('.wn-dash'),nova=get('.wn-nova'),auto=get('.wn-automatic')
  const lifeText=get('.wn-squad small'),experience=get('.wn-squad em'),nav=get('.wn-squad nav')
  const uiDash=get('.wn-dash span'),uiNova=get('.wn-nova strong')
  let active=true,mode='',ready=false,stick=null,after=null,notice=0,raf,previous=0,budget=0,last=-1
  let played=b.tick>0,lastHit=-10
  const keys=new Set()
  const set=(el,v)=>{if(el.textContent!==String(v))el.textContent=v}
  const meter=(el,ratio)=>{el.style.transform='scaleX('+Math.min(1,Math.max(0,ratio))+')'}
  const store=()=>{if(remember(s,b))save(true)}
  const stop=()=>{stick=null;keys.clear();b.command(MOVE,0,0)}
  function tell(text,ms=1880){
    set(pin,text);pin.classList.add('show')
    notice=performance.now()+ms
  }
  function syncAuto(){
    const state=s.watch.autoCast
    auto.classList.toggle('on',state);set(auto,state?'自动':'手动')
    auto.setAttribute('aria-pressed',String(state))
  }
  function ascend(id){
    if(low){tell('进阶 · '+ARTS[id].ascend);return}
    pin.classList.remove('show')
    crest.style.setProperty('--crest',ARTS[id].color)
    crest.className='wn-bloom'
    crest.innerHTML=img('watchArt'+(8+id))+'<div><small>武技进阶</small><b>'+ARTS[id].ascend+'</b><span>'+ARTS[id].effect+'</span></div>'
    void crest.offsetWidth;crest.classList.add('lit','symbol-'+id)
  }
  function skills(){
    nav.innerHTML=b.arts.map((n,i)=>n?'<i class="'+(evolved(b.arts,i)?'glow':'')+'">'+img(artPic(b.arts,i))+'<small>'+n+'</small></i>':'').join('')
  }
  function update(){
    const tick=b.tick,boss=b.captain,n=b.level,limit=levelMarks[n]||0,prev=levelMarks[n-1]||0
    set(duration,'剩余 '+seconds(b)+' 秒')
    set(count,b.kills);set(lifeText,b.p.hp+' / '+b.p.max)
    set(experience,limit?'武技 '+n+'　'+(b.xp-prev)+' / '+(limit-prev):'武技已满')
    set(status,boss?b.m.chiefName+'　'+Math.max(0,Math.ceil(100*boss.hp/boss.max))+'%':'首领将至　'+Math.ceil(b.m.arrival-tick/FPS)+' 秒')
    meter(track,boss?boss.hp/boss.max:tick/(b.m.arrival*FPS))
    track.classList.toggle('danger',!!boss);meter(life,b.p.hp/b.p.max)
    meter(exp,limit?(b.xp-prev)/(limit-prev):1)
    set(uiDash,b.dash?(b.dash/FPS).toFixed(1)+' 秒':'冲刺')
    dash.classList.toggle('locked',b.dash>0)
    nova.classList.toggle('primed',b.energy>=100)
    nova.style.setProperty('--charge',Math.floor(b.energy)+'%')
    set(uiNova,b.energy===100?'可用':Math.floor(b.energy)+'%')
    const show=b.until>=tick&&b.combo>=4
    if(show)set(chain,b.combo+' 连击')
    chain.classList.toggle('show',show)
  }
  function overlay(kind){
    stop();mode=kind
    shade.hidden=false
    shade.innerHTML='<div class="wn-sheet wn-'+kind+'-page">'+(kind==='choose'?choices(b):kind==='end'?dock(b,after):camp(b))+'</div>'
    shade.setAttribute('aria-label',shade.querySelector('h2').textContent)
    if(kind!=='end')store()
    shade.querySelector('button')?.focus({preventScroll:true})
  }
  function resume(){
    mode='';shade.hidden=true;shade.replaceChildren()
    previous=0;budget=0
  }
  function suspend(){
    if(!active||mode)return
    if(b.stage==='active')overlay('pause')
  }
  function move(pointer){
    const rect=canvas.getBoundingClientRect()
    return {x:(pointer.clientX-rect.x)*W/rect.width,y:(pointer.clientY-rect.y)*H/rect.height}
  }
  on(plane,'pointerdown',e=>{
    if(stick||!ready||mode||e.button!==0)return
    const {x,y}=move(e)
    stick={x,y,dx:0,dy:0,id:e.pointerId}
    plane.setPointerCapture(e.pointerId)
    played=true;pin.classList.remove('show')
  })
  on(plane,'pointermove',e=>{
    if(!stick||e.pointerId!==stick.id)return
    const {x,y}=move(e),dx=x-stick.x,dy=y-stick.y,n=Math.hypot(dx,dy)
    if(n>56){stick.x=x-56*dx/n;stick.y=y-56*dy/n}
    stick.dx=dx/Math.max(23,n);stick.dy=dy/Math.max(23,n)
  })
  const release=e=>{if(stick?.id===e.pointerId)stick=null}
  for(const kind of ['pointerup','lostpointercapture','pointercancel'])on(plane,kind,release)
  on(window,'keydown',e=>{
    if(mode||!ready||e.repeat||!['Space','KeyE','KeyA','KeyS','KeyD','KeyW','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))return
    e.preventDefault()
    if(e.code==='Space'||e.code==='KeyE')use(e.code==='Space'?DODGE:NOVA)
    else keys.add(e.code)
  })
  on(window,'keyup',e=>keys.delete(e.code))
  function steer(){
    const pressed=(a,k)=>+(keys.has(a)||keys.has(k))
    const dx=stick?.dx??(pressed('ArrowRight','KeyD')-pressed('ArrowLeft','KeyA'))
    const dy=stick?.dy??(pressed('ArrowDown','KeyS')-pressed('ArrowUp','KeyW'))
    b.command(MOVE,dx*100,dy*100)
  }
  function use(op){
    if(!ready||mode||!active)return
    steer()
    if(!b.command(op))tell(op===NOVA?'击退敌人积蓄能量，满 100% 即可释放。':'冲刺还在恢复。',1130)
    else update()
  }
  on(root,'click',e=>{
    const el=e.target.closest('[data-wn]')
    if(!el||!active||el.disabled)return
    const [k,q]=el.dataset.wn.split(':')
    if(mode){
      if(!shade.contains(el))return
      if(k==='learn'&&mode==='choose'&&b.command(PICK,+q)){
        stop();skills();resume();store();update()
      }else if(k==='resume'&&mode==='pause')resume()
      else if(k==='shelter'&&mode!=='end'){store();leave('camp')}
      else if(mode==='end'&&(k==='leave'||k==='retry'||k==='next'&&after.next))leave(k)
      return
    }
    if(k==='automatic'){
      s.watch.autoCast=!s.watch.autoCast;syncAuto();store()
      tell(s.watch.autoCast?'大招蓄满后自动释放':'点击右下方释放大招')
    }
    if(k==='pause')suspend()
    if(k==='dash')use(DODGE)
    if(k==='nova')use(NOVA)
  })
  b.emit=(type,d)=>{
    field.event(type,d)
    if(type==='learn'){
      const special=d.bloom>=0,id=special?d.bloom:d.id
      sound(special?'corona':'upgrade')
      if(special)ascend(id)
      else tell('领悟 · '+artTitle(b.arts,id))
    }
    if(type==='dash')sound('temper')
    if(type==='nova'){
      sound(b.dragon>=0?'companion':'magic')
      set(glow,dragonName(b.dragon));glow.classList.remove('cast')
      void glow.offsetHeight;glow.classList.add('cast')
    }
    if(type==='chief'){sound('fury');tell('首领 · '+b.m.chiefName)}
    if(type==='hit'&&b.tick-lastHit>8){sound('hit',.5);lastHit=b.tick}
    if(type==='hurt')sound('fury',.46)
  }
  function loop(now){
    if(!active)return
    raf=requestAnimationFrame(loop)
    if(mode||!ready)return
    budget+=previous?Math.min(150,now-previous):0
    previous=now
    if(now>notice)pin.classList.remove('show')
    while(b.ready&&budget>=1000/FPS){
      steer()
      if(s.watch.autoCast&&b.energy>=100)b.command(NOVA)
      b.step();budget-=1000/FPS
      if(b.tick%150===0&&b.ready)store()
    }
    if(b.tick===last)return
    last=b.tick
    plane.classList.toggle('near-north',b.p.y<145)
    field.draw(stick);update()
    if(b.stage==='choose'){sound('delivery');overlay('choose');return}
    if(!b.ready&&!after){
      after=settleWatch(s,b);save(true);sound(b.stage==='won'?'win':'lose')
      overlay('end');return
    }
    if(!played&&b.tick===59&&b.p.hp>0)tell('按住战场滑动，松手停步。',1500)
  }
  skills();syncAuto();update()
  field.ready.then(()=>{
    if(!active)return
    ready=true;field.draw(null)
    if(b.stage==='choose')overlay('choose')
    else if(!mode)tell(b.tick?'巡夜继续':'按住滑动走位，自动攻击最近的敌人。',2100)
  })
  on(document,'visibilitychange',()=>{if(document.hidden)suspend()})
  on(window,'blur',suspend)
  on(window,'pagehide',suspend,true)
  raf=requestAnimationFrame(loop)
  return {stopAuto:suspend,back(){
    if(mode==='end')leave('camp')
    else if(mode==='pause')resume()
    else if(mode==='choose'){store();leave('camp')}
    else suspend()
  },destroy(){
    active=false;b.emit=null;cancelAnimationFrame(raf);goAbort.abort()
  }}
}
