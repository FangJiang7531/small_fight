import {prefersQuiet} from '../quiet.js'
import {img,svg,note,rewards,esc} from '../ui.js'
import {FOES} from '../content.js'
import {enterRampart,checkpoint,settleRampart} from './progress.js'
import {GUNS,MISSIONS,QUARTERS,DECREES,namesFor,STRENGTH,matchGoal,rangeOf} from './book.js'
import {STEP,power,refund,roster,hotCost,waveBonus,meteorDelay,firepower} from './battle.js'
import {review,reviewButton} from './review.js'
import {paintDefense} from './paint.js'

const cmd=(key,text,cls='',name='')=>'<button type="button" data-rp="'+key+'" class="'+cls+'"'+(name?' aria-label="'+esc(name)+'"':'')+'>'+text+'</button>'
const priority=['自动','重敌','快敌']
const title=(b,t)=>GUNS[t.kind].short+' · '+(t.level===3?GUNS[t.kind].branches[t.path][0]:t.level+' 级')+'　攻 '+power(t,b.doctrine)+'　距 '+rangeOf(t,b.doctrine)
function shell(b){
  const pads=b.pads.map(({x,y},i)=>'<button type="button" data-rp="pad:'+i+'" class="rp-pad" style="left:'+x/3.6+'%;top:'+y/4.5+'%"></button>').join('')
  return '<section class="rp-shell rp-zone'+b.m.zone+'"><header class="rp-bar">'+cmd('pause',svg('pause',23),'rp-square','暂停守城')+
    '<div class="rp-meter"><span>'+img('shield')+'<b class="rp-hp"></b></span><span>'+img('rally')+'<b class="rp-money"></b> 军令</span></div>'+
    cmd('scout','<small>'+b.m.name+' '+svg('info',13)+'</small><b class="rp-wave-no"></b>','rp-wave','查看各波敌情')+cmd('pace','','rp-square','切换倍速')+'</header>'+
    cmd('scout','','rp-intel','查看敌情')+'<div class="rp-field"><canvas aria-hidden="true"></canvas>'+pads+
    '<div class="rp-notice" role="status"></div></div>'+
    '<div class="rp-dock"><div class="rp-hint" aria-live="polite"></div><div class="rp-kit"></div>'+
    '<div class="rp-signal">'+cmd('spell',img('meteor')+'<span></span>','rp-spell','陨火')+
    cmd('auto','','rp-auto','切换自动迎敌')+cmd('wave','','rp-wave-btn')+'</div></div>'+
    '<div class="rp-shroud" role="dialog" aria-modal="true" hidden></div></section>'
}
function scout(b,wave){
  const list=roster(b.m,wave)
  const units=[...new Set(list.map(e=>e.id))].map(id=>{
    const group=list.filter(e=>e.id===id)
    const e=group[0],max=Math.max(...group.map(q=>q.max))
    const tip=e.boss?'突破即失守，优先用鹰眼狙击。':e.air?'飞行单位，炮台无法命中。':e.id===11?'巫医每隔数秒为附近单位回复生命。':
      e.armor>.35?'重甲单位，可用雷击或碎甲炮台。':e.speed>82?'速度较快，试着用冰塔减速。':'沿道路前进，炮击可同时阻挡多个。'
    return '<div class="rp-enemy">'+img(FOES[id].pic)+'<div><b>'+FOES[id].name+' × '+group.length+'</b>'+
      '<small>生命 '+e.max+(max>e.max?'~'+max:'')+'　护甲 '+Math.round(e.armor*100)+'%　移速 '+Math.round(e.speed)+'</small><p>'+tip+'</p></div></div>'
  }).join('')
  const lanes=b.lines.map((_,i)=>(i?'支路':'主路')+' '+list.filter(e=>e.lane===i).length+' 名').join('　·　')
  return '<h2>前哨敌情</h2><p>第 '+(wave+1)+' 波　/　'+lanes+'</p>'+
    '<nav class="rp-waves">'+Array.from({length:b.m.waves},(_,i)=>cmd('scout:'+i,i+1,i===wave?'current':'','第 '+(i+1)+' 波')).join('')+'</nav>'+
    units+cmd('resume','回到战场','rp-main')
}
function panel(kind,b,{pad}){
  const m=b.m
  if(kind==='pause')return '<h2>暂歇片刻</h2><p>'+QUARTERS[m.zone].name+'　/　第 '+(b.wave+1)+' 波　/　军策 · '+DECREES[b.doctrine][0]+'</p>'+
    '<div class="rp-now">'+img('rally')+'<div><b>'+m.badge+(matchGoal(m.id,b.towers)?'　✓':'')+'</b><p>'+m.goal+'</p></div></div>'+
    note('点塔可升级，三级可选专精。'+(b.lines.length===2?'两路同时来袭，交汇处更易夹击。':'弯道附近的塔可以拦住更多敌人。'))+
    note('本局陨火可打出 '+firepower(m.id,b.doctrine)+' 点范围伤害，每 '+meteorDelay(b.doctrine)+' 秒恢复。')+
    reviewButton(b)+'<div class="rp-row">'+cmd('retryPrompt','重新布阵')+cmd('leave','保存离开')+'</div>'+
    cmd('resume','继续守城','rp-main')+note(b.phase==='running'?'离开后从本波开战前重新布阵。':'布阵已保存，稍后可从这里继续。')
  if(kind==='retry')return '<h2>重新开始本关？</h2>'+note('本关军令、布阵和波次进度会重置，已有星章不受影响。')+
    '<div class="rp-row">'+cmd('pause','取消')+cmd('retry','重新开始','rp-main')+'</div>'
  if(kind==='sell')return '<h2>拆除这座塔？</h2>'+note('返还 '+refund(b.towers[pad])+' 军令。战斗会在关闭后继续。')+
    '<div class="rp-row">'+cmd('resume','取消')+cmd('sell','拆除','rp-main')+'</div>'
}
function report(b,out){
  const win=b.won
  const receipt=Object.keys(out.items).length?rewards(out.items):note('本次没有新增星章，已领过的奖励会保留。')
  const stars=namesFor(b.m).map((name,i)=>{
    const active=out.run&(1<<i),fresh=out.earned&(1<<i)
    return '<div class="'+(active?'lit':'')+'" style="--n:'+i+'"><i>★</i>'+name+'<small>'+(fresh?'新获得':active?'已完成':'未达成')+'</small></div>'
  }).join('')
  const badge=win?'<div class="rp-stamps">'+stars+'</div>'+receipt:'<div class="rp-now">'+img('bastion2')+'<p>'+
    (b.list.some(e=>e.air)?'飞行敌人能躲过炮击。试试在弯道布置弩楼，用冰塔拖慢它们。':
    b.list.some(e=>e.boss)?'首领突破会直接失守。试试鹰眼弩楼，把目标切换到重敌。':'把冰塔和雷塔放在相邻塔位，减速后的敌人会受到更强的雷击。')+'</p></div>'
  return '<h2>'+(win?'防线稳固':'港门失守')+'</h2><p>'+b.m.name+'　·　击退 '+b.kills+' 名　·　耐久 '+b.lives+'/'+STRENGTH+'</p>'+
    badge+(out.opened.length?note('新军策已开放 · '+out.opened.join('、')+'，可在防区更换。'):'')+
    reviewButton(b)+'<div class="rp-row">'+cmd('leave','返回防区')+cmd('retry','再次挑战',out.next?'':'rp-main')+'</div>'+
    (out.next?cmd('next','下一防区 · '+MISSIONS[b.m.id+1].name,'rp-main'):'')
}
function towerKit(b,pad){
  const t=b.towers[pad]
  if(!t)return GUNS.map((g,k)=>cmd('build:'+k,img(g.pic)+'<b>'+g.short+'</b><small>'+g.job+' · '+g.price[0]+'</small>','rp-buy',g.name)).join('')
  const g=GUNS[t.kind]
  const upgrade=t.level===1?cmd('upgrade','<b>升级至二级</b><small>攻击 +'+(power({...t,level:2},b.doctrine)-power(t,b.doctrine))+' · '+hotCost(t)+' 军令</small>','rp-level'):
    t.level===2?g.branches.map(([name,text],i)=>cmd('upgrade:'+i,'<b>'+name+' · '+hotCost(t)+'</b><small>'+text+'</small>','rp-path')).join(''):
    '<div class="rp-skill">'+img(g.pic)+'<div><b>'+g.branches[t.path][0]+' · 满级</b><small>'+g.branches[t.path][1]+'</small></div></div>'
  return '<div class="rp-change">'+cmd('priority',img(g.pic)+'<small>目标 · '+priority[t.priority]+'</small>')+upgrade+
    cmd('sellPrompt','拆除<small>+'+refund(t)+'</small>','rp-sell')+'</div>'
}
function waveLabel(b){
  const seen=[...new Set(b.list.map(e=>e.id))]
  const brief=b.list.some(e=>e.boss)?'首领突破即失守':b.list.some(e=>e.air)?'飞行敌人 · 用弩楼拦截':seen.includes(11)?'巫医会治疗附近敌人':
    seen.includes(7)?'石像重甲 · 雷击穿透':b.lines.length>1?'双路同时进攻':'拦在港门之前'
  return '<span>'+seen.map(id=>img('m'+id,'',FOES[id].name)).join('')+'</span><b>'+b.list.length+' 名来敌</b><small>'+brief+'</small>'
}

export function mountRampart({root,s,id,save,sound,leave}){
  const r=s.rampart,b=enterRampart(s,id)
  if(!b)throw Error('当前防线尚未开放')
  save()
  root.innerHTML=shell(b)
  const get=q=>root.querySelector(q)
  const area=get('.rp-field'),kit=get('.rp-kit'),hint=get('.rp-hint'),notice=get('.rp-notice')
  const hp=get('.rp-hp'),money=get('.rp-money'),wave=get('.rp-wave-no'),auto=get('.rp-auto')
  const pace=get('[data-rp="pace"]'),start=get('.rp-wave-btn'),spell=get('.rp-spell'),timer=spell.querySelector('span')
  const shade=get('.rp-shroud'),intel=get('.rp-intel')
  const pads=[...area.querySelectorAll('.rp-pad')]
  const low=prefersQuiet(s),paint=paintDefense(get('canvas'),b,low)
  const control=new AbortController()
  const on=(el,event,cb)=>el.addEventListener(event,cb,{signal:control.signal})
  let pad=Math.max(0,b.towers.indexOf(null)),modal='',over=false,last=0,frame=0,acc=0
  let autoWait=0,aim=null,held=-1,msgUntil=0,lastSound=0,result=null,shownWave=-1,then=0
  let upgradeBtns=[],buildBtns=[]
  const set=(el,text)=>{const str=String(text);if(el.textContent!==str)el.textContent=str}
  const remember=()=>{if(checkpoint(s,b))save()}
  function tell(text,duration=1650){
    set(notice,text);notice.classList.add('open')
    msgUntil=performance.now()+duration
  }
  function kitRefresh(){
    kit.innerHTML=towerKit(b,pad)
    upgradeBtns=[...kit.querySelectorAll('[data-rp^="upgrade"]')]
    buildBtns=[...kit.querySelectorAll('.rp-buy')]
    for(let i=0;i<pads.length;i++){
      const t=b.towers[i]
      pads[i].setAttribute('aria-label',(i+1)+' 号'+(t?GUNS[t.kind].short+' '+t.level+' 级':'空位'))
      pads[i].setAttribute('aria-pressed',pad===i?'true':'false')
    }
    update()
  }
  function update(){
    set(hp,b.lives+'/'+STRENGTH);set(money,b.funds)
    hp.classList.toggle('danger',b.lives<5)
    set(pace,r.pace+'×');set(auto,r.auto?'自动开':'自动关')
    auto.classList.toggle('on',r.auto)
    const active=b.phase==='running'
    set(start,active?'剩余 '+(b.list.length-b.spawned+b.creeps.length)+' 名':autoWait>0?'迎敌 · '+Math.ceil(autoWait)+' 秒':'迎战第 '+(b.wave+1)+' 波')
    start.classList.toggle('active',active)
    start.disabled=active
    set(timer,aim?'取消':b.cast>0?Math.ceil(b.cast)+' 秒':'陨火')
    spell.classList.toggle('armed',!!aim)
    spell.classList.toggle('ready',active&&b.cast===0)
    const t=b.towers[pad]
    for(const btn of upgradeBtns)btn.classList.toggle('poor',b.funds<hotCost(t))
    for(let i=0;i<buildBtns.length;i++)buildBtns[i].classList.toggle('poor',b.funds<GUNS[i].price[0])
    if(b.wave!==shownWave){
      shownWave=b.wave;intel.innerHTML=waveLabel(b);set(wave,'第 '+(b.wave+1)+' / '+b.m.waves+' 波')
    }
    const count=b.towers.filter(Boolean).length
    const skill=matchGoal(b.m.id,b.towers)
    set(hint,aim?'按住瞄准，松开投下陨火':t?title(b,t):!count&&id===0?'① 已选金色空位，点下方弩楼建造':
      count===1&&!id&&!active?'② 再造一座炮台，点迎战开战':!id&&!active&&b.wave===1?'③ 点已建塔可升级，点空位可新建':
      !id&&active&&!b.cast?'点「陨火」再点敌群，造成范围伤害':
      (skill?'★ ':'☆ ')+b.m.goal)
  }
  function pause(kind,wave=b.wave){
    const wasReview=modal==='review',wasScout=modal==='scout'
    aim=null;held=-1
    modal=kind;shade.hidden=false
    const tone=kind==='end'?(b.won?'won':'lost'):kind
    const html=kind==='end'?report(b,result):kind==='scout'?scout(b,wave):kind==='review'?review(b,wave):panel(kind,b,{pad})
    shade.innerHTML='<div class="rp-card rp-'+tone+'-card'+(kind==='review'&&wasReview||kind==='scout'&&wasScout?' switching':'')+'">'+html+'</div>'
    shade.setAttribute('aria-label',shade.querySelector('h2').textContent)
    notice.classList.remove('open')
    ;(shade.querySelector('[aria-pressed=true]')||shade.querySelector('button'))?.focus({preventScroll:true})
  }
  function hide(){
    modal='';shade.hidden=true;shade.replaceChildren()
    last=performance.now();then=0;update()
  }
  function go(){
    if(!b.waveStart()){tell('先点下方塔楼，部署一座守塔');return}
    autoWait=0;update()
  }
  function finish(){
    if(result)return
    result=settleRampart(s,b);save(true);sound(b.won?'win':'lose')
    pause('end')
  }
  b.emit=(type,e)=>{
    paint.event(type,e)
    if(type==='wave')sound('delivery')
    if(type==='build')sound('temper')
    if(type==='meteor')sound('magic')
    if(type==='leak')sound('fury')
    if(type==='boss')tell(FOES[e.id].name+'来袭，别让首领突破！')
    if(type==='clear'){
      aim=null;held=-1;autoWait=r.auto?6:0
      tell('守住了！补给 +'+waveBonus(b.m)+' 军令');sound('gather')
      remember();update()
    }
    if(type==='hit'&&performance.now()-lastSound>310){
      sound('hit');lastSound=performance.now()
    }
  }
  function frameLoop(now){
    if(over)return
    frame=requestAnimationFrame(frameLoop)
    if(modal)return
    if(then&&now-then<(low?47:26))return
    then=now
    const dt=last?Math.min((now-last)/1000,.12):0
    last=now
    if(now>msgUntil)notice.classList.remove('open')
    if(b.phase==='running'){
      acc+=dt*r.pace
      while(acc>=STEP&&b.phase==='running'){b.step();acc-=STEP}
      if(b.phase!=='running')acc=0
    }else if(autoWait>0){
      autoWait=Math.max(0,autoWait-dt)
      if(!autoWait)go()
    }
    paint.draw(dt,pad,aim)
    if(b.phase==='done'){finish();return}
    update()
  }
  function handle(key,i){
    if(over)return
    if(modal){
      if(key==='leave'){leave('leave',id);return}
      if(key==='next'&&result?.next){leave('next',id+1);return}
      if(key==='retry'&&(modal==='end'||modal==='retry')){
        r.active=null;save();leave('retry',id);return
      }
      if(key==='review'&&['pause','end','review'].includes(modal)){
        pause('review',Number.isInteger(i)?i:-1);return
      }
      if(modal==='review'){
        if(key==='reviewBack')pause(result?'end':'pause')
        return
      }
      if(modal==='end')return
      if(modal==='scout'&&key==='scout'&&Number.isInteger(i))pause('scout',i)
      if(key==='resume')hide()
      if(key==='pause')pause('pause')
      if(key==='retryPrompt')pause('retry')
      if(key==='sell'&&modal==='sell'){
        const sold=b.dispose(pad)
        if(!sold)tell('军令不足以重建，不能拆除最后一座塔')
        else {remember();kitRefresh();sound('gather')}
        hide()
      }
      return
    }
    if(key==='pause'||key==='scout'){pause(key);return}
    if(key==='pace'){r.pace=r.pace%3+1;save();sound('click')}
    if(key==='auto'){
      r.auto=!r.auto;save();sound('click')
      autoWait=r.auto&&b.phase==='deploy'&&b.towers.some(Boolean)?6:0
      tell(r.auto?'自动迎敌已开启，每波间隔 6 秒':'已关闭自动迎敌')
    }
    if(key==='wave'){go();return}
    if(key==='spell'){
      if(b.phase!=='running')tell('开战后可释放陨火')
      else if(b.cast>0)tell('陨火将在 '+Math.ceil(b.cast)+' 秒后恢复')
      else {
        aim=aim?null:{x:180,y:225}
        if(aim)notice.classList.remove('open')
        sound('click')
      }
      update();return
    }
    if(key==='pad'){
      pad=i;sound('click');kitRefresh()
      if(b.towers[i])tell(GUNS[b.towers[i].kind].tip,2250)
      else notice.classList.remove('open')
      return
    }
    if(key==='build'){
      const g=GUNS[i]
      if(!b.build(pad,i)){tell('还差 '+(g.price[0]-b.funds)+' 军令 · '+g.job);return}
      const empty=b.towers.findIndex((t,k)=>!t&&k>pad)
      if(empty!==-1)pad=empty
      else if(b.towers.includes(null))pad=b.towers.indexOf(null)
      remember();kitRefresh();return
    }
    if(key==='upgrade'){
      if(!b.improve(pad,Number.isInteger(i)?i:-1)){
        tell('还差 '+(hotCost(b.towers[pad])-b.funds)+' 军令');return
      }
      notice.classList.remove('open');remember();kitRefresh();return
    }
    if(key==='priority'){
      b.switchPriority(pad)
      tell(['塔楼自动选择目标','优先瞄准高耐久目标','优先瞄准移动较快的敌人'][b.towers[pad].priority])
      sound('click');remember();kitRefresh();return
    }
    if(key==='sellPrompt'){pause('sell');return}
    update()
  }
  on(root,'click',ev=>{
    const btn=ev.target.closest('[data-rp]')
    if(!btn||btn.disabled||over)return
    const [key,i]=btn.dataset.rp.split(':')
    if(aim&&key==='pad'){
      const p=b.pads[+i]
      b.castMeteor(p.x,p.y);aim=null;update();return
    }
    handle(key,+i)
  })
  const locate=ev=>{
    const r=area.getBoundingClientRect()
    return {x:(ev.clientX-r.left)/r.width*360,y:(ev.clientY-r.top)/r.height*450}
  }
  on(area,'pointerdown',ev=>{
    if(!aim||modal||!ev.isPrimary)return
    held=ev.pointerId;aim=locate(ev)
    area.setPointerCapture(held)
  })
  on(area,'pointermove',ev=>{if(aim&&held===ev.pointerId)aim=locate(ev)})
  on(area,'pointerup',ev=>{
    if(!aim||modal||held!==ev.pointerId)return
    const {x,y}=locate(ev)
    if(b.castMeteor(x,y))aim=null
    held=-1;update()
  })
  on(area,'pointercancel',()=>{held=-1;aim=null;update()})
  function suspend(){
    if(over||modal)return
    pause('pause');save()
  }
  on(document,'visibilitychange',()=>{if(document.hidden)suspend()})
  on(window,'blur',suspend)
  function back(){
    if(modal==='end'){leave('leave',id);return}
    if(modal==='review'){pause(result?'end':'pause');return}
    if(modal==='retry'){pause('pause');return}
    if(modal){hide();return}
    if(aim){aim=null;held=-1;update();return}
    pause('pause')
  }
  kitRefresh()
  frame=requestAnimationFrame(frameLoop)
  return {back,stopAuto:suspend,destroy(){
    over=true;cancelAnimationFrame(frame);control.abort();b.emit=null;paint.destroy()
  }}
}
