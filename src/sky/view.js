import {STEP} from './flight.js'
import {prefersQuiet} from '../quiet.js'
import {chronicle,bindReview} from './journal.js'
import {waveReview,sampleWing} from './log.js'
import {canFly,FLIGHT_TYPES,stars} from './chart.js'
import {SkyView} from './paint.js'
import {starsRow,goalText} from './panel.js'
import {img,svg,num,note,rewards} from '../ui.js'
import {bondText} from '../dragon-bond.js'
import {DRAGONS} from '../content.js'

const button=(key,label,cls='',title='')=>'<button type="button" data-air="'+key+'" class="'+cls+'"'+(title?' aria-label="'+title+'"':'')+'>'+label+'</button>'
const set=(el,label)=>{if(el.textContent!==label)el.textContent=label}
export function mountFlight({root,s,f,leave,save,settle,sound}){
  const r=f.route,type=FLIGHT_TYPES[f.dragon],dragon=DRAGONS[f.dragon],reduced=prefersQuiet(s)
  const header='<div class="sky-cap">'+button('pause',svg('pause',22),'sky-pause','暂停巡空')+
    '<div><b>'+r.number+' · '+r.name+'</b><small class="sky-wave"></small></div>'+button('pilot','助飞','sky-assist','切换辅助飞行')+'</div>'+
    '<div class="sky-banner"><span></span><div><b></b><i></i></div></div>'
  const footer='<div class="sky-controls"><div class="sky-hp">'+img(dragon.pic)+'<div><b>'+dragon.name+'</b><span></span></div></div>'+
    '<div class="sky-score"><strong></strong><small></small></div>'+
    button('breath',img(dragon.icon)+'<span>'+type.skill+'<small></small></span><i></i>','sky-breath',type.skill)+'</div>'
  root.innerHTML='<div class="sky-shell lane-'+r.zone+'"><canvas aria-label="拖动巨龙飞行，避开敌弹" tabindex="0"></canvas>'+
    '<div class="sky-head">'+header+'</div>'+footer+'<div class="sky-call" hidden></div><div class="sky-mask"></div></div>'
  const el=key=>root.querySelector('.sky-'+key),canvas=root.querySelector('canvas')
  const stage=new SkyView(canvas,f,reduced),overlay=el('mask'),alert=el('call'),pilot=el('assist')
  const wave=el('wave'),hp=el('hp').querySelector('span'),score=el('score').querySelector('strong')
  const buff=el('score').querySelector('small'),count=el('breath').querySelector('small'),fill=el('breath').querySelector('i')
  const bar=el('banner'),label=bar.querySelector('span'),detail=bar.querySelector('b'),track=bar.querySelector('i')
  const controller=new AbortController()
  const on=(node,evt,fn)=>node.addEventListener(evt,fn,{signal:controller.signal})
  const book=bindReview(root,on,sound),events=[]
  const review=()=>waveReview(book,f,events)
  const modal=(title,body,foot,state='')=>chronicle({
    title,place:r.region+'　/　'+r.number,art:'wing'+(f.dragon*3+1),scene:'air'+r.zone,
    stamp:state==='sky-pass'?'cup':'',body,foot,state,theme:'wing-sky'
  })
  let status='loading',alive=true,raf=0,pointer=null,lost=0,previous=0,endMessage=0
  let result=null,lastHit=0
  const keys=new Set()
  const shout=(txt,duration=1.18)=>{
    endMessage=f.time+duration
    alert.textContent=txt;alert.hidden=false
  }
  f.emit=(name,e)=>{
    if(name==='wave'||name==='boss')events.push(sampleWing(f))
    stage.event(name,e)
    if(name==='burst'){sound(['fury','tide','lunar'][f.dragon],.72);shout(e)}
    if(name==='pickup')sound('gather',.64)
    if(name==='ouch')sound('hit')
    if(name==='kill'&&f.time-lastHit>=.26){sound('hit',.58);lastHit=f.time}
    if(name==='boss'){shout('首领降临　'+r.boss,1.6);sound('magic')}
    if(name==='alert')shout('红色预警 · 移出火线',.95)
  }
  const sync=()=>{
    if(f.time>=endMessage)alert.hidden=true
    const boss=f.boss,raw=Math.floor(f.charge)
    set(wave,(boss?'首领战':'第 '+Math.max(1,f.wave)+' / '+r.waves+' 波')+'　·　'+Math.max(0,Math.ceil(f.limit-f.time))+' 秒')
    set(hp,'♥'.repeat(f.p.hp)+'♡'.repeat(f.p.max-f.p.hp))
    set(score,num(f.score))
    set(buff,f.ice>0?'凝时 '+Math.ceil(f.ice)+' 秒':f.fire>0?'灼烧 '+Math.ceil(f.fire)+' 秒':f.boost>0?'强化 '+Math.ceil(f.boost)+' 秒':'击败 '+f.kills)
    set(count,raw>=100?'释放龙息':raw+'%')
    el('breath').classList.toggle('charged',raw>=100)
    fill.style.width=raw+'%'
    pilot.classList.toggle('is-on',f.assist)
    pilot.setAttribute('aria-pressed',String(f.assist))
    set(pilot,f.assist?'接管':'助飞')
    bar.classList.toggle('is-boss',!!boss)
    set(label,boss?r.boss:'航程')
    set(detail,boss?Math.ceil(100*boss.hp/boss.max)+'%':'距离首领 '+Math.max(0,Math.ceil(f.enter-f.time))+' 秒')
    track.style.width=Math.min(100,boss?100*boss.hp/boss.max:100*f.time/f.enter)+'%'
  }
  const render=()=>{stage.paint();sync()}
  const show=(state,html)=>{
    keys.clear();pointer=null;cancelAnimationFrame(raf)
    status=state;overlay.innerHTML=html;overlay.hidden=false
    for(const element of [canvas,el('head'),el('controls')])element.inert=true
  }
  const resume=()=>{
    if(!alive||status==='result'||f.won!==null)return
    status='live';overlay.hidden=true;overlay.replaceChildren()
    for(const element of [canvas,el('head'),el('controls')])element.inert=false
    previous=performance.now();lost=0
    render();raf=requestAnimationFrame(frame)
  }
  const pause=()=>{
    if(status!=='live')return
    save()
    show('pause',modal('巡空暂停',
      '<h3>'+r.name+' · '+num(f.score)+' 分</h3>'+starsRow(0,goalText(r))+
      review()+note('已击败 '+f.kills+' 名敌军，受伤 '+f.hits+' 次。')+note('离开后本次飞行不结算。'),
      button('back','退出航线','btn dark')+button('resume','继续飞行','btn')))
  }

  const finish=()=>{
    if(result)return
    result=settle()
    sound(f.won?'win':'lose')
    const next=f.won&&r.i<11&&canFly(s,r.id+1)
    const grade=stars(result.run)
    const stats='<div class="sky-record"><strong>'+num(f.score)+'<small>'+(result.record?'刷新纪录':'积分')+'</small></strong>'+
      '<strong>'+f.longest+'<small>最高连斩</small></strong><strong>'+f.hits+'<small>受伤次数</small></strong></div>'
    const body='<h3>'+r.name+' · '+(f.won?'本次 '+grade+' 星':'击败 '+f.kills+' 名敌军')+'</h3>'+
      stats+starsRow(result.run,goalText(r))+review()+
      (result.earned?rewards(result.items)+(result.bond?note(bondText(result.bond),'good'):''):
        note(f.won?'本次达成的星标已领取，历史共 '+result.total+' 星。':f.p.hp?'时限已到，集中火力攻击首领。':'试试助飞，或在红色预警带出现时释放龙息。'))
    show('result',modal(f.won?'航线突破':'暂时返航',body,
      button('back','航图','btn dark')+button('retry','再飞一次',next?'btn blue':'btn')+
      (next?button('next','下一站','btn shine'):''),f.won?'sky-pass':'sky-loss'))
  }
  const frame=now=>{
    if(!alive||status!=='live')return
    lost+=Math.min(.1,Math.max(0,(now-previous)/1000));previous=now
    while(lost>=STEP&&f.won===null){
      if(keys.size)f.move(f.p.x+(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*STEP*330,
        f.p.y+(Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp')))*STEP*360)
      f.step();lost-=STEP
    }
    render()
    if(f.won!==null)finish()
    else raf=requestAnimationFrame(frame)
  }
  const manual=()=>{
    if(!f.assist)return
    f.assist=false;f.move(f.p.x,f.p.y)
    shout('已接管飞行')
  }
  on(canvas,'pointerdown',e=>{
    if(status!=='live'||pointer||e.button!==0)return
    e.preventDefault();manual()
    canvas.setPointerCapture(e.pointerId)
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY}
  })
  on(canvas,'pointermove',e=>{
    if(pointer?.id!==e.pointerId||status!=='live')return
    const k=1.21
    f.move(f.p.dx+(e.clientX-pointer.x)*420/canvas.clientWidth*k,f.p.dy+(e.clientY-pointer.y)*800/canvas.clientHeight*k)
    pointer.x=e.clientX;pointer.y=e.clientY
  })
  for(const name of ['pointercancel','lostpointercapture','pointerup'])on(canvas,name,e=>{
    if(pointer?.id===e.pointerId)pointer=null
  })
  const cast=()=>{
    if(!f.burst())shout(f.charge<100?'击败敌军为龙息充能':'等敌人进入射程',.79)
    sync()
  }
  on(root,'click',e=>{
    const b=e.target.closest('[data-air]')
    if(!b||!alive)return
    const key=b.dataset.air
    if(key!=='breath')sound('click')
    if(key==='back'&&['ready','pause','result'].includes(status)){leave('back');return}
    if((key==='retry'||key==='next')&&status==='result'){leave(key);return}
    if(key==='resume'&&['ready','pause'].includes(status)){resume();return}
    if(status!=='live')return
    if(key==='pause')pause()
    if(key==='pilot'){
      pointer=null;keys.clear()
      if(f.assist)manual()
      else{f.assist=true;shout('助飞开启 · 拖动即可接管')}
      sync()
    }
    if(key==='breath')cast()
  })
  on(window,'keydown',e=>{
    if(status!=='live')return
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){
      e.preventDefault();manual();keys.add(e.code)
    }
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)cast()}
  })
  on(window,'keyup',e=>keys.delete(e.code))
  on(document,'visibilitychange',()=>{if(document.hidden)pause()})
  on(window,'blur',pause)
  const watch=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{if(alive)stage.resize()}):null
  watch?.observe(canvas)
  on(window,'resize',()=>stage.resize())
  const back=()=>{
    if(status==='live')pause()
    else if(status==='pause')resume()
    else leave('back')
  }
  function destroy(){
    alive=false;cancelAnimationFrame(raf);controller.abort();watch?.disconnect();f.emit=()=>{}
  }
  function ready(){
    if(!alive||status!=='loading')return
    render()
    show('ready',modal('龙翼巡空',
      '<h3>'+r.name+' · '+r.boss+'</h3>'+starsRow(s.sky.medals[r.id],goalText(r))+review()+
      note('拖动巨龙，别让红色弹幕碰到背上的白点。')+note(type.title+' · '+type.style)+note('自动攻击，点右上角「助飞」可代为躲避。'),
      button('back','返回','btn dark')+button('resume','开始巡空','btn shine')))
  }
  const timer=setTimeout(ready,2300)
  controller.signal.addEventListener('abort',()=>clearTimeout(timer))
  stage.ready.then(()=>{clearTimeout(timer);ready()})
  return {back,destroy}
}
