import {prefersQuiet} from './quiet.js'
import {DT} from './battle.js'
import {rankGlyph,RANK_SOUND} from './rank-art.js'
import {FOES,BLESS,HERO_QUALITY} from './content.js'
import {img,esc,fmt} from './ui.js'
import {clamp} from './world.js'
import {BattleField} from './visual/field.js'
import {frame,pausePanel,exitPanel,blessPanel,resultPanel,skill} from './visual/panels.js'

const subjects=line=>line.filter(u=>u.type==='h'||u.type==='d')
const change=(el,value)=>{
  if(el&&el.textContent!==String(value))el.textContent=value
}
const setWidth=(el,ratio)=>{if(el)el.style.width=clamp(ratio*100,0,100).toFixed(2)+'%'}
const clockText=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const squadHealth=line=>line.reduce((n,u)=>n+u.hp,0)

/** 入口只消费 Battle 事件。所有奖励和导航一律交回宿主。 */
export function mountBattle(ctx){
  const root=document.getElementById('battle')
  const {battle:b,state:s,sound,save,toast,settle}=ctx
  const low=!!prefersQuiet(s)
  if(ctx.replay)b.auto=true
  const sides=b.fronts.map(subjects)
  const skills=sides[0]
  const initial=b.fronts.map(line=>line.length)
  const maxHp=b.fronts.map(squadHealth)
  root.innerHTML=frame(ctx,skills)
  const $=key=>root.querySelector('.bv-'+key)
  const all=selector=>Array.from(root.querySelectorAll(selector))
  const refs={}
  for(const key of ['canvas','top','deck','overlay','timer','wave','beads','size','kills','hint','streak','ultimate','auto','speed','casts','combo','waveflag','foe','ally'])refs[key]=$(key)
  const {canvas,overlay,deck,top}=refs
  const fields=new BattleField(canvas,b,low)
  const cards=all('.bv-skill').map((button,i)=>({button,u:skills[i],overlay:button.querySelector('.bv-spent'),count:button.querySelector('.bv-count'),life:button.querySelector('.bv-hp i')}))
  const tokens=all('.bv-token[data-index]').map(el=>{
    const [side,i]=el.dataset.index.split('-')
    return {el,u:sides[side][i],life:el.querySelector('.bv-hp i')}
  })
  const beads=all('.bv-beads i')
  const forecast=refs.hint
  const stepSpeed=refs.speed.querySelector('b')
  const cuts=refs.combo.querySelector('b')
  const charge=refs.ultimate?.querySelector('b')
  const anger=refs.streak?.querySelector('i')
  let mode='live',active=true,ready=false,leaving=false,result=null,automatic=false,timer=4
  let previous=0,carry=0,doneTime=0,frameId=0,stamp=0,popEnd=0,bannerEnd=0
  let lastStreak=0,latestHint='',lastHit=-5,lastSpell=-5,focused=null
  const queued=[]
  const entrance=$('cutin'),seen=new Set()
  let lastEntrance=-10
  function specialEntrance(e){
    if(low||e.a.side||e.id===10||b.pvp||ctx.replay)return false
    const actor=e.a,dragon=actor.type==='d'
    if(!dragon&&actor.type!=='h')return false
    const now=performance.now()/1000
    if(!e.manual&&(seen.has(actor.type)||now-lastEntrance<1.55))return false
    if(now-lastEntrance<.7)return false
    lastEntrance=now;seen.add(actor.type)
    const q=dragon?[5,2,1][actor.id]:HERO_QUALITY[actor.id]
    const code=dragon?'drake':'tale'
    entrance.style.top=(top.offsetTop+top.offsetHeight+5)+'px'
    entrance.innerHTML='<div class="rarity-'+q+'">'+img(code+actor.id,'battle-splash')+'<span><small>'+rankGlyph(q)+esc(actor.name)+'</small><b>'+esc(e.name)+'</b></span></div>'
    return true
  }
  const observers=new AbortController()
  const on=(el,name,fn)=>el.addEventListener(name,fn,{signal:observers.signal})
  const resize=()=>{if(active)fields.resize(top,deck)}
  const sizeObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null
  if(sizeObserver)sizeObserver.observe(root)
  on(window,'resize',resize)
  resize()
  fields.load.then(()=>{if(active)ready=true})
  const fallback=setTimeout(()=>{ready=true},1100)

  function announce(text,period=1.1){
    latestHint=text
    popEnd=b.clock+period*s.settings.speed
    change(refs.hint,text)
  }
  function wave(text,boss=false){
    refs.waveflag.innerHTML='<i></i><b>'+esc(text)+'</b><i></i>'
    refs.waveflag.classList.toggle('is-boss',boss)
    refs.waveflag.classList.add('is-shown')
    bannerEnd=b.clock+.88*Math.sqrt(s.settings.speed)
  }
  function rememberCast(name,pic,side){
    if(queued.length>=3)queued.shift().el.remove()
    const node=document.createElement('div')
    node.innerHTML=img(pic)+'<b>'+esc(name)+'</b>'
    if(side)node.className='is-enemy'
    refs.casts.append(node)
    queued.push({el:node,end:b.clock+.94*Math.sqrt(s.settings.speed)})
  }
  b.view=(kind,e)=>{
    if(!active)return
    fields.fx.on(kind,e)
    if(kind==='wave'){
      wave(e.boss?'首领来袭 · '+FOES[b.spec.leader].name:'第 '+e.wave+' 波',e.boss)
    }else if(kind==='seal'&&!e.beat){
      rememberCast(e.name,e.pic,0)
      sound(RANK_SOUND[e.rank],.60);lastSpell=b.clock
    }else if(kind==='cast'){
      refs.waveflag.classList.remove('is-shown')
      if(!specialEntrance(e))rememberCast(e.name,e.icon||(e.id===10?'thunder':e.a.pic),e.a.side)
      if(!e.a.side&&b.clock-lastSpell>.43*s.settings.speed){sound('magic');lastSpell=b.clock}
    }else if(kind==='hit'&&!e.dot&&!e.a.side&&b.clock-lastHit>.20*s.settings.speed&&b.clock-lastSpell>.25){
      sound('hit');lastHit=b.clock
    }else if(kind==='tap'){
      announce('全军集火！',.83)
    }else if(kind==='warning'){
      announce('首领蓄力 · '+e.name,.92)
    }
  }
  function gauge(el,n,max){
    if(!el)return
    setWidth(el.querySelector('i'),n/Math.max(1,max))
    change(el.querySelector('span'),Math.ceil(n*100/Math.max(1,max))+'%')
  }
  function updateHud(force=false){
    if(!force&&stamp&&b.frame-stamp<2)return
    stamp=b.frame
    change(stepSpeed,s.settings.speed+'×')
    change(refs.timer,clockText(Math.max(0,Math.ceil(b.limit-b.clock))))
    refs.timer.classList.toggle('low',b.limit-b.clock<10)
    change(refs.wave,'第 '+Math.max(1,b.wave)+' / '+b.spec.waves+' 波')
    for(let i=0;i<beads.length;i++)beads[i].classList.toggle('is-lit',i<Math.max(1,b.wave))
    change(refs.size,'我方 '+b.fronts[0].length+' / '+initial[0])
    change(refs.kills,'击败 '+b.kills+' / '+b.total)
    if(b.mode==='raid'&&b.boss)gauge(refs.foe,b.boss.hp,b.boss.max)
    if(b.pvp||ctx.replay){
      if(b.pvp){
        gauge(refs.ally,squadHealth(b.fronts[0]),maxHp[0])
        gauge(refs.foe,squadHealth(b.fronts[1]),maxHp[1])
      }
      for(const {el,u,life} of tokens){
        el.classList.toggle('is-down',u.hp<=0)
        setWidth(life,u.hp/u.max)
      }
    }else{
      if(b.cart)gauge(refs.ally,b.cart.hp,b.cart.max)
      refs.auto.classList.toggle('is-on',b.auto)
      refs.auto.setAttribute('aria-pressed',String(b.auto))
      change(refs.auto.querySelector('span'),b.auto?'自动':'手动')
      setWidth(anger,b.rage/b.rageCap)
      refs.ultimate.classList.toggle('is-ready',b.rage>=b.rageCap)
      change(charge,b.rage>=b.rageCap?'释放':Math.floor(b.rage*100/b.rageCap)+'%')
      for(const {button,u,overlay:veil,count,life} of cards){
        const cooldown=Math.max(0,u.skillCD),off=u.hp<=0,lock=u.frozen>0||u.stun>0
        button.classList.toggle('is-down',off)
        button.classList.toggle('is-ready',!cooldown&&!off&&!lock)
        button.classList.toggle('is-frozen',lock)
        veil.style.height=(off?100:clamp(cooldown/u.skillMax*100,0,100)).toFixed(1)+'%'
        change(count,off?'退场':lock?'受控':cooldown>0?Math.ceil(cooldown):'')
        setWidth(life,u.hp/u.max)
      }
    }
    const streak=b.streak>=3&&b.clock-b.lastDeath<=1.55
    refs.combo.classList.toggle('is-shown',streak)
    if(streak&&b.streak!==lastStreak){
      lastStreak=b.streak;change(cuts,b.streak)
      if(!low&&typeof refs.combo.animate==='function')refs.combo.animate([{scale:'1.17'},{scale:'1'}],{duration:170})
    }
    while(queued.length&&queued[0].end<b.clock)queued.shift().el.remove()
    if(b.clock>=bannerEnd)refs.waveflag.classList.remove('is-shown')
    let message='点击敌人集火 · 怒气满后可释放天罚'
    if(!ready)message='集结军团…'
    else if(b.won!==null)message=ctx.replay?'回放结束':b.won?'战斗胜利':'战斗结束'
    else if(ctx.replay)message='战斗回放 · '+(b.mode==='raid'?'首领伤害 '+fmt(b.bossDamage):'双方自动施法')
    else if(b.pvp)message='双方自动交战 · 无法手动施法'
    else if(b.clock<popEnd)message=latestHint
    else if(b.portal){
      const prompt=b.core?(b.fronts[1].length?'点击发光星核':'清场成功 · 点亮星核'):'星门试炼'
      message=prompt+'　·　'+(b.captures>=2?'双核达成 +1 星':'已点亮 '+b.captures+' / 2')
    }
    else if(b.mode==='raid')message='首领伤害　'+fmt(b.bossDamage)
    else if(b.mode==='rush')message='守住矿车　·　击败 '+b.kills+' / '+b.total
    else if(b.boss?.hp>0)message=b.boss.name+'　生命 '+Math.ceil(100*b.boss.hp/b.boss.max)+'%'
    else if(!b.auto&&b.rage>=b.rageCap)message='怒气已满 · 点击雷霆横扫全场'
    else if(!b.auto)message='手动施法 · 点亮起的头像释放技能'
    else if(b.clock>3.5)message='总伤害 '+fmt(b.damage)+'　·　治疗 '+fmt(b.healed)
    change(forecast,message)
  }
  function show(panel,html){
    if(mode==='live')focused=document.activeElement
    entrance.replaceChildren()
    mode=panel;overlay.hidden=false
    overlay.className='bv-overlay is-'+mode
    overlay.innerHTML=html
    if(panel==='result')overlay.scrollTop=0
    overlay.querySelector('button')?.focus({preventScroll:true})
  }
  function resume(){
    if(b.choices.length){
      show('choose',blessPanel(b));return
    }
    overlay.innerHTML='';overlay.hidden=true;mode='live';previous=0
    if(focused&&root.contains(focused))focused.focus({preventScroll:true})
  }
  function pause(){
    if(b.won!==null)return
    show('pause',pausePanel(b,skills,ctx.replay))
  }
  function stopAuto(){
    if(!automatic)return
    automatic=false
    $('autoline')?.remove()
  }
  function complete(){
    if(mode!=='live')return
    mode='ending'
    const fallback={win:b.won,items:{},extra:'',xp:0,glory:0,first:false,unlocks:[]}
    result=ctx.replay?fallback:(settle()||fallback)
    automatic=!!(result.first&&result.win&&b.mode==='story'&&!ctx.replay&&ctx.chainLeft>0)
    sound(result.win||b.mode==='raid'?'win':'lose')
    refs.waveflag.classList.remove('is-shown')
    refs.combo.classList.remove('is-shown')
    entrance.replaceChildren()
    refs.casts.replaceChildren()
    deck.classList.add('bv-quiet')
  }
  function finish(){
    if(mode!=='ending')return
    show('result',resultPanel(ctx,result,automatic))
  }
  function leave(kind){
    if(leaving||!active)return
    leaving=true
    if(kind==='auto'&&!automatic){leaving=false;return}
    automatic=false
    ctx.leave(kind)
  }
  function report(tab){
    stopAuto()
    $('earn').hidden=tab!=='results'
    $('report').hidden=tab!=='report'
    $('scroll').scrollTop=0
    for(const btn of all('.bv-tabs button'))btn.classList.toggle('is-on',btn.dataset.battle===tab)
  }
  function command(el){
    if(!active||leaving)return
    const [key,value]=el.dataset.battle.split(':')
    if(ctx.replay&&['auto','skill','ultimate','choose','retry','next'].includes(key))return
    if(mode!=='live'&&!overlay.contains(el))return
    sound('click')
    switch(key){
      case 'pause':pause();break
      case 'resume':resume();break
      case 'askExit':show('exit',exitPanel(ctx));break
      case 'exit':leave('back');break
      case 'speed':
        s.settings.speed=s.settings.speed%3+1;save()
        change(stepSpeed,s.settings.speed+'×')
        break
      case 'auto':
        if(!b.pvp){
          b.auto=!b.auto;s.settings.autoSkill=b.auto;save()
          announce(b.auto?'自动施法已开启':'已切换手动施法')
        }
        break
      case 'ultimate':
        if(!b.ultimate())announce(b.rage<b.rageCap?'怒气不足 · 点击敌人更快积攒':'等敌军进入战场再释放')
        break
      case 'skill':{
        const u=skills[Number(value)]
        if(!u)break
        if(!b.request(u.uid)){
          const msg=!u.hp?'本场已退场':u.frozen>0||u.stun>0?'受控中':u.skillCD>0?'还需 '+u.skillCD.toFixed(1)+' 秒':'等待敌人进入范围'
          announce(skill(u).skill+' · '+msg,1.4)
        }
        break
      }
      case 'choose':
        if(mode==='choose'&&b.choose(Number(value))){
          resume();sound('upgrade')
          announce('获得祝福 · '+BLESS[value][0],1.25)
        }
        break
      case 'results':case 'report':if(mode==='result')report(key);break
      case 'cancel':stopAuto();toast('已取消本轮连战');break
      case 'next':case 'back':case 'retry':case 'home':
        if(mode==='result')leave(key)
        break
    }
    if(active&&mode==='live')updateHud(true)
  }
  function back(){
    if(!active)return
    if(mode==='result'){
      if(automatic)stopAuto()
      else if(!$('report').hidden)report('results')
      else leave('back')
    }else if(mode==='live')pause()
    else if(mode==='pause'||mode==='exit')resume()
    else if(mode==='choose')show('exit',exitPanel(ctx))
    else if(mode==='ending'){stopAuto();finish()}
  }
  on(root,'click',e=>{
    const cmd=e.target.closest('[data-battle]')
    if(cmd){e.stopPropagation();command(cmd)}
  })
  on(canvas,'pointerdown',e=>{
    if(!active||mode!=='live'||e.button!==0||!ready)return
    if(ctx.replay){toast('当前为战斗回放');return}
    if(b.pvp){toast('竞技场由双方自动交战');return}
    // 文字标签也能点亮星核，避免短屏触碰标签时误锁定下方的敌人。
    let {x,y}=fields.pointAt(e.clientX,e.clientY)
    if(b.core){
      const pos=fields.p.world(e.clientX,e.clientY)
      const dy=fields.p.y(pos.y)-fields.p.y(b.core.y)
      if(Math.abs(pos.x-b.core.x)<=38&&dy>=26&&dy<=57){
        x=b.core.x;y=b.core.y
      }
    }
    if(!b.tap(x,y))announce('点击敌人即可集火')
    updateHud(true)
  })
  on(document,'visibilitychange',()=>{
    previous=0
    if(document.hidden&&mode==='live')pause()
    if(document.hidden)stopAuto()
  })
  // 自己的时间累积器使用秒。暂停和标签页切换不会把丢失的时间补到模拟器中。
  function tick(now){
    if(!active||leaving)return
    const dt=previous?clamp((now-previous)/1000,0,.12):0
    previous=now
    if(!document.hidden){
      if(mode==='live'){
        const delta=ready?dt*s.settings.speed:0
        carry+=delta
        while(carry>=DT&&b.won===null&&!b.choices.length){
          fields.beforeStep()
          b.step()
          carry-=DT
        }
        fields.render(b.clock+carry,delta,clamp(carry/DT,0,1),dt)
        updateHud(b.won!==null)
        if(b.won!==null)complete()
        else if(b.choices.length){carry=0;show('choose',blessPanel(b))}
      }else if(mode==='ending'){
        doneTime+=dt
        fields.render(b.clock+doneTime,dt,1)
        if(doneTime>(low?.09:.49))finish()
      }else if(mode==='result'&&automatic){
        timer-=dt
        change($('autoline')?.querySelector('b'),Math.max(0,Math.ceil(timer)))
        if(timer<=0)leave('auto')
      }
    }
    if(active&&!leaving)frameId=requestAnimationFrame(tick)
  }
  if(b.pvp)wave('对决开始')
  updateHud(true)
  frameId=requestAnimationFrame(tick)
  function destroy(){
    if(!active)return
    active=false
    clearTimeout(fallback)
    observers.abort()
    sizeObserver?.disconnect()
    cancelAnimationFrame(frameId)
    b.view=null
    root.replaceChildren()
  }
  return {destroy,back,stopAuto}
}
