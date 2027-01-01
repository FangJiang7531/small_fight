import {stamp,HZ,SAMPLE,EDGE,compare,gradeOf} from './course.js'
import {medals,medalNames} from './panel.js'
import {CourseView} from './paint.js'
import {img,svg,note,rewards} from '../ui.js'
import {prefersQuiet} from '../quiet.js'
import {chronicle,bindReview} from '../sky/journal.js'
import {gateReview} from './journal.js'
import {DRAGONS} from '../content.js'

const button=(key,text,cls='',aria='')=>'<button type="button" class="'+cls+'" data-race="'+key+'"'+(aria?' aria-label="'+aria+'"':'')+'>'+text+'</button>'
const set=(node,txt)=>{if(node.textContent!==txt)node.textContent=txt}
const quit=button('back','返回','btn dark')
const difference=(a,b)=>Math.abs(a-b)<1?'并驾齐驱':(a>b?'落后 ':'领先 ')+(Math.abs(a-b)/60).toFixed(2)+' 秒'
const clamp=n=>Math.max(-EDGE,Math.min(EDGE,n))

export function mountRace({root,s,f,rival,opponent,leave,settle,save,sound}){
  const r=f.route,watch=f.ghost,d=DRAGONS[f.pilot],low=prefersQuiet(s)
  const intro=watch?'录影回放':opponent?'同场追逐':'单人计时'
  const badge=watch?'回放':opponent?'对飞':'单飞'
  const header='<div class="sky-cap">'+button('pause',svg('pause',22),'sky-pause','暂停竞速')+
    '<div><b>'+r.title+'</b><small class="lap-time"></small></div><span class="lap-label">'+badge+'</span></div>'+
    '<div class="sky-banner"><span>航程</span><div><b></b><i></i></div></div>'
  const footer='<div class="sky-hp">'+img(d.pic)+'<div><b>穿环</b><span></span></div></div>'+
    '<div class="sky-score"><strong></strong><small></small></div>'+
    button('boost',img('speed')+'<span>'+(watch?'观察':'冲刺')+'<small></small></span><i></i>','sky-breath','满能量冲刺')
  root.innerHTML='<div class="sky-shell race-shell lane-'+r.zone+'"><canvas aria-label="左右拖动瞄准风环" tabindex="0"></canvas>'+
    '<div class="sky-head">'+header+'</div><div class="sky-controls">'+footer+'</div><div class="sky-mask"></div></div>'
  const find=q=>root.querySelector(q),canvas=find('canvas'),mask=find('.sky-mask'),speed=find('.sky-score strong'),info=find('.sky-score small')
  const view=new CourseView(canvas,f,rival,low,s.race.trail)
  const bar=find('.sky-banner i'),progress=find('.sky-banner b'),counter=find('.sky-hp span'),timer=find('.lap-time')
  const boost=find('.sky-breath'),power=find('.sky-breath small'),charge=find('.sky-breath i')
  const main=[find('.sky-head'),canvas,find('.sky-controls')]
  const controller=new AbortController(),on=(target,evt,fn)=>target.addEventListener(evt,fn,{signal:controller.signal})
  const book=bindReview(root,on,sound),crossings=[]
  const dialog=(title,art,body,foot,state='',stamp='')=>chronicle({
    title,place:r.title+'　/　'+badge,art,scene:'course'+r.zone,stamp,body,foot,state,theme:'wing-race'
  })
  const routeReview=()=>gateReview(book,r,crossings,opponent)
  let state='loading',frame=0,previous=0,acc=0,drag=null,played=false,order=false,ended=false,rate=1
  let diff=opponent?'追赶对手':'精准 0 次'
  const keys=new Set()
  f.emit=(name,e)=>{
    if(name==='ring'){
      crossings.push({...e,x:f.x,time:f.tick})
      view.event(e)
      sound(e.precise?'gather':e.pass?'click':'hit',e.pass?.8:.45)
      diff=opponent?difference(f.tick,opponent.splits[e.i]):'精准 '+f.perfect+' 次'
    }
    if(name==='boost')sound('tide',.65)
  }
  function display(){
    view.paint()
    set(progress,Math.min(r.length,Math.round(f.z/60))+' / '+r.length+' 米')
    bar.style.width=Math.min(100,100*f.z/r.finish)+'%'
    set(timer,stamp(f.tick)+(watch?'　× '+rate:'　·　连环 '+f.streak))
    set(speed,f.speed+' 米/秒');set(info,diff)
    set(counter,f.passed+' / '+r.rings)
    set(power,f.boost?(f.boost/60).toFixed(1)+' 秒':watch?'切换速度':f.ready?'点按释放':f.charge+'%')
    charge.style.width=(f.boost?100*f.boost/144:f.charge)+'%'
    boost.classList.toggle('charged',f.ready||!!f.boost)
    if(watch)boost.setAttribute('aria-label','切换回放速度')
  }
  function show(next,html){
    cancelAnimationFrame(frame);state=next;keys.clear();drag=null;order=false
    for(const n of main)n.inert=true
    mask.innerHTML=html;mask.hidden=false
  }
  function resume(){
    if(ended||!['pause','ready'].includes(state))return
    for(const n of main)n.inert=false
    mask.hidden=true;mask.replaceChildren();state='live'
    acc=0;previous=performance.now();frame=requestAnimationFrame(loop)
  }
  function pause(){
    if(state!=='live')return
    save()
    show('pause',dialog(watch?'回放暂停':'竞速暂停','flyer'+(f.pilot*3+1),
      '<h3>'+r.title+' · '+stamp(f.tick)+'</h3>'+note('已穿过 '+f.passed+' 环，其中精准 '+f.perfect+' 环。')+
      routeReview()+note(watch?'回放不会改动个人成绩。':'退出这次飞行将不记录成绩。'),quit+button('resume','继续','btn')))
  }
  function finish(){
    if(played)return
    played=true
    const result=watch?null:settle(),grade=gradeOf(f)
    sound(grade>0?'win':'loot',.75)
    const duel=opponent?(compare(f,opponent)===0?'打成平手':compare(f,opponent)<0?'挑战成功':'对手领先'):''
    const head=watch?'回放结束':duel||(result?.record?'个人最佳':'飞抵终点')
    const stats='<div class="sky-record"><strong>'+stamp(f.tick)+'<small>用时</small></strong><strong>'+f.passed+' / '+r.rings+'<small>穿环</small></strong><strong>'+f.perfect+'<small>精准</small></strong></div>'
    const other=opponent?note(difference(f.tick,opponent.tick)+'　·　对手 '+stamp(opponent.tick)+'　精准 '+opponent.perfect+' / '+opponent.passed):''
    const loot=watch?note('这次是回放，不计成绩。'):result?.expired?note('已进入新一周。上周航线仅供体验。'):
      (result?.unlock?note('已解锁并换上「'+result.unlock+'」尾迹','good'):'')+
      (Object.keys(result?.items||{}).length?rewards(result.items):note(grade===3?'本航线金章已领取。':'下个目标　'+medalNames[grade+1]+'　'+medals(r)[grade]))
    show('result',dialog(head,'flyer'+(f.pilot*3+1),'<h3>'+r.title+' · '+medalNames[grade]+'</h3>'+
      stats+routeReview()+other+note('最高连环 '+f.longest+'　·　冲刺 '+f.bursts+' 次'+(!watch&&result?.record?'　·　个人最佳':''))+loot,quit+
      (!watch&&!result?.expired?button('watch','看回放','btn blue'):'')+(!watch&&r.id===3?button('board','同服榜','btn blue'):'')+button('retry',watch?'亲自挑战':'再飞一次','btn shine'),watch?'wing-replay':opponent&&compare(f,opponent)>0||!grade?'sky-loss':'sky-pass',grade?'port'+(5+grade):''))
  }
  function loop(now){
    if(state!=='live'||ended)return
    acc+=Math.max(0,Math.min(.14,(now-previous)/1000))*rate;previous=now
    while(acc>=1/HZ&&!f.finished){
      if(!watch&&keys.size)view.axis=clamp(view.axis+(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*2)
      const sample=f.tick%SAMPLE===0
      f.step(view.axis,order)
      if(sample)order=false
      rival?.step()
      acc-=1/HZ
    }
    display()
    if(f.finished)finish()
    else frame=requestAnimationFrame(loop)
  }
  function use(){
    if(state!=='live')return
    if(watch){rate=rate===1?2:rate===2?3:1;sound('click');return}
    if(f.ready)order=true
  }
  on(canvas,'pointerdown',e=>{
    if(watch||state!=='live'||drag!==null||e.button!==0)return
    e.preventDefault();drag=e.pointerId;canvas.setPointerCapture(drag);view.axis=clamp(view.pointer(e.clientX))
  })
  on(canvas,'pointermove',e=>{if(drag===e.pointerId&&state==='live')view.axis=clamp(view.pointer(e.clientX))})
  for(const name of ['pointercancel','lostpointercapture','pointerup'])on(canvas,name,e=>{if(drag===e.pointerId)drag=null})
  on(window,'keydown',e=>{
    if(state!=='live')return
    if(['ArrowRight','ArrowLeft'].includes(e.code)){e.preventDefault();keys.add(e.code)}
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)use()}
  })
  on(window,'keyup',e=>keys.delete(e.code))
  on(root,'click',e=>{
    const b=e.target.closest('[data-race]')
    if(!b||ended)return
    const key=b.dataset.race
    if(key==='boost'){use();return}
    sound('click')
    if(key==='pause')pause()
    else if(key==='resume')resume()
    else if(key==='back'&&state!=='live')leave('back')
    else if((key==='retry'||key==='watch'||key==='board')&&state==='result')leave(key)
  })
  on(document,'visibilitychange',()=>{if(document.hidden)pause()})
  on(window,'blur',pause)
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(!ended)view.resize()}):null
  observer?.observe(canvas)
  on(window,'resize',()=>view.resize())
  function ready(){
    if(state!=='loading'||ended)return
    display()
    show('ready',dialog(intro,'flyer'+(f.pilot*3+1),'<h3>'+r.title+' · '+r.rings+' 道风环</h3>'+routeReview()+
      (watch?note('点右下角切换回放速度。'):note('按住屏幕横滑，把白点移到下方刻度的亮色区域。')+note('精准穿环两次可点冲刺。双环任选一侧。'))+
      (opponent?note('对手成绩　'+stamp(opponent.tick)+'　·　精准 '+opponent.perfect+' 次'):note('金章　'+medals(r)[2])),
      quit+button('resume',watch?'开始回放':'起飞','btn shine')))
  }
  const wait=setTimeout(ready,1800)
  view.ready.then(()=>{clearTimeout(wait);ready()})
  return {
    back(){if(state==='live')pause();else if(state==='pause')resume();else leave('back')},
    destroy(){ended=true;clearTimeout(wait);cancelAnimationFrame(frame);observer?.disconnect();controller.abort();f.emit=null}
  }
}
