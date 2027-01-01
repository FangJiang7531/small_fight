import {prefersQuiet,watchQuiet} from './quiet.js'
import {museumPanel,handleMuseum,bindMuseum} from './museum/panel.js'
import {handleVoyage} from './voyage/panel.js'
import {bindMuster,handleMuster} from './muster/panel.js'
import {bindHeroes} from './heroes/panel.js'
import {handleWatch} from './watch/panel.js'
import {startWatch} from './watch/progress.js'
import {mountWatch} from './watch/view.js'
import {handleRampart} from './rampart/panel.js'
import {mountRampart} from './rampart/view.js'
import {bindNest} from './dragons/nest.js'
import {bindPlaces} from './harbor/places.js'
import {bindMotion} from './harbor/motion.js'
import {locationStyle} from './harbor/scenes.js'
import {bindDetails} from './harbor/inspect.js'
import {resourceHint} from './harbor/codex.js'
import {coachAction,pilotPanel,guideOnPage,nextPointer} from './harbor/coach.js'
import {dailyLight} from './harbor/journal.js'
import {kilnPic,shopLevel} from './harbor/panel.js'
import {chainCount,pressSize,refuel,fuels,fireTimer,fireCap,reserveOptions,CHAIN,maxChain} from './harbor/progress.js'
import {device,fixedOrigin,selectHost,address,decodeBytes} from './handset.js'
import {bindFolio} from './folio.js'
import {mountHunt} from './hunt/view.js'
import {handleHunt} from './hunt/panel.js'
import {enterHunt} from './hunt/progress.js'
import {mountRace} from './race/view.js'
import {handleRace,raceEntry} from './race/panel.js'
import {openRun,replayOf,sameCourse} from './race/replay.js'
import {startRace,finishRace} from './race/progress.js'
import {mountFlight} from './sky/view.js'
import {entryOf,manual} from './sky/panel.js'
import {startFlight,settleFlight} from './sky/progress.js'
import {artsPanel} from './bond-panel.js'
import {switchArt,dragonBond} from './dragon-bond.js'
import {createPatrol,frontier,topBar,forgeMeter,gearStrip} from './frontier.js'
import {extraKeys,extraPanel} from './extra-panels.js'
import {handleRift} from './rift-panel.js'
import {handleExtra} from './extra-actions.js'
import {progressForge,slotTitle,nextForge,armorArt,rankOf} from './chronicle.js'
import {FEATURES,HEROES,HERO_QUALITY,TROOPS,ITEMS,PACKS,EXCHANGE,DRAGONS} from './content.js'
import * as W from './world.js'
import {fileResume,readSave,saveTo,decodeSave,cleanName,SAVE_KEY} from './save.js'
import {makePanel} from './panels.js'
import {beginBattle,settle} from './modes.js'
import {Battle} from './battle.js'
import {createSocial} from './social.js'
import {mountBattle} from './arena-view.js'
import {createAudio} from './audio.js'
import {bestQuality,welcomeArt,createCeremonies} from './ceremony.js'
import {ensureEvent,advanceEvent,claimEvent} from './ops.js'
import {$,all,asset,topNumbers,esc,svg,img,action,btn,bar,box,flex,head,loot,rewards,note,portrait,fmt,num,res,tabs,lockedText} from './ui.js'

const root=$('#game'),town=$('#home'),layer=$('#layer'),popup=$('#popup'),fx=$('#effects'),field=$('#battle')
bindFolio(popup)
bindMuseum(layer)
bindMuster(layer)
bindHeroes(layer)
bindNest(layer)
const motion=bindMotion(root)
bindPlaces(layer,root)
let storage,tabCopy
try{storage=window.localStorage}catch{}
try{if(location.protocol==='file:')tabCopy=window.sessionStorage}catch{}
const fileCopy=location.protocol==='file:'?fileResume(window.history,performance.getEntriesByType('navigation')[0]?.type==='reload'):null
const loaded=readSave(storage,Date.now(),tabCopy,fileCopy)
let s=loaded.state
const music=createAudio(()=>s.settings)
const sound=music.sound
const ceremony=createCeremonies({popup,sound,reduced:()=>prefersQuiet(s)})
const patrol=createPatrol(()=>s,()=>{
  topNumbers(s);delayedSave()
})
const socialKeys=['guild','arena','chat','regatta']
let stack=[],battleUI=null,dialogActions=[],toastTimer,scheduleSave,storageProblem=false
let activePage=()=>stack.at(-1)
let initialBackup=loaded.corrupt
let lastSave=0,dirty=false
const details=bindDetails({root,state:()=>s,sound,battle:()=>battleUI,stopPress,visit:to=>{
  if(to==='gather'){go('gather');return}
  const [key,tab,id]=to.split(':')
  open(key,tab,id)
}})
const social=createSocial({
  state:()=>s,page:()=>battleUI||!popup.hidden||details.active()?null:activePage()||null,
  refresh:()=>{if(!battleUI&&popup.hidden&&!details.active())refresh()},
  award:(title,items,display=items)=>{W.award(s,items);commit();showLoot(title,display)},
  confirm:ask,open,back,toast,save:()=>save(true),input:promptText,
  race:(code,replay)=>{
    let target
    try{target=openRun(code)}catch{toast('录影不完整，请刷新周榜。');return}
    if(target.route.id!==3||s.race.week!==target.route.week){toast('周赛已换线，请核对设备日期。');return}
    open('race',3)
    const p=activePage();p.friend=target;p.solo=false;paint();launchRace(p,replay)
  },
  fight:options=>launch('arena',options),replayRaid:options=>launch('raid',{...options,replayOnly:true})
})
function attachGuild(){
  Object.defineProperty(s,'guildBonus',{configurable:true,enumerable:false,get:()=>W.clamp(Number(social.bonus())||0,0,1)})
}
function save(backup=false){
  if(initialBackup&&storage){
    try{
      const bad=storage.getItem(SAVE_KEY)
      if(bad)storage.setItem(SAVE_KEY+'.damaged',bad)
    }catch{}
    initialBackup=false
  }
  clearTimeout(scheduleSave)
  dirty=false
  const ok=saveTo(storage,s,backup,tabCopy)
  // 文件版刷新时浏览器可能隔离存储且不派发 pagehide。主动操作需同步刷新历史副本。
  fileCopy?.snapshot(s,backup)
  if(!ok&&!storageProblem)toast('本机无法写入存档，请在设置中导出进度。',5200)
  storageProblem=!ok;lastSave=Date.now()
  return ok
}
function delayedSave(){
  dirty=true
  if(Date.now()-lastSave>850)save()
  else {clearTimeout(scheduleSave);scheduleSave=setTimeout(()=>save(),400)}
}
function toast(message,ms=2200){
  const el=$('#toast')
  el.textContent=message;el.classList.add('show')
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),ms)
}
function reduced(){
  root.classList.toggle('reduced',prefersQuiet(s))
  motion.settle()
}
function homeTicker(){
  return social.ticker()||(!s.today.login?'风铃港 · 今日签到补给已备好':'风铃港 · 旗帜升起，军团整装待发')
}
function drawHome(){
  town.innerHTML=frontier(s,homeTicker());patrol.reset();nextPointer(s,town)
  $('.motes').innerHTML=W.arr(19,i=>'<i style="left:'+((i*57+13)%98)+'%;top:'+((i*31+9)%79)+'%;animation-delay:-'+(i*.82)+'s"></i>').join('')
}
function updateMission(){
  const q=W.mission(s),el=$('.mission')
  if(!el)return
  el.querySelector('span').textContent=q.current+'/'+q.total
  el.querySelector('.mission-level')?.style.setProperty('--rate',Math.min(100,100*q.current/Math.max(1,q.total))+'%')
  if(s.harbor.hints&&s.mission===0&&q.ready&&$('.pico-coach'))$('.pico-coach .pico-talk span').textContent='第一件装备铸好了，点「领取」。'
  if(dailyLight(s)&&!$('.edge-icon[data-a="open:pilot"] .dot'))$('.edge-icon[data-a="open:pilot"]')?.insertAdjacentHTML('beforeend','<i class="dot"></i>')
  if(el.classList.contains('ready')!==q.ready){
    el.classList.toggle('ready',q.ready);el.dataset.a=q.ready?'claim:mission':'guide'
    el.querySelector('strong').textContent=q.ready?'领取':'前往'
    el.querySelector('i').innerHTML=svg(q.ready?'check':'flag',16)
    nextPointer(s,town)
    if(q.ready&&!prefersQuiet(s))el.animate([{scale:1},{scale:1.07},{scale:1}],{duration:350})
  }
}
function wallet(types){
  if(!types)return ''
  return '<div class="sheet-wallet">'+types.map(k=>action('resource:'+k,img(k)+'<b data-bag="'+k+'">'+fmt(s.bag[k])+'</b>','res',ITEMS[k]+'详情')).join('')+'</div>'
}
function paint(restore=0,transition=''){
  const p=activePage()
  if(!p){
    const leaving=!layer.hidden
    layer.hidden=true;town.inert=false;layer.replaceChildren();drawHome()
    motion.home(leaving,town)
    return
  }
  const data=p.key==='pilot'?pilotPanel(s,p):p.key==='museum'?museumPanel(s,p):socialKeys.includes(p.key)?social.panel(p):extraKeys.includes(p.key)?extraPanel(s,p):makePanel(s,p)
  if(!data){stack.pop();toast('该区域当前无法进入');paint();return}
  const {html,title=FEATURES[p.key]?.[1],foot='',wallet:coins=['coin','food','wood','gem'],tabs:options}=data
  const tabHtml=options?tabs(options,p.tab):''
  const previous=layer.hidden?null:layer.firstElementChild?.dataset
  layer.innerHTML='<section role="dialog" aria-label="'+esc(title)+'" class="sheet" data-page="'+p.key+'" data-tab="'+p.tab+'" '+locationStyle(p,s)+'>'+
    '<div class="sheet-top">'+action('back',svg('left'),'round','返回')+'<h2>'+esc(title)+'</h2>'+action('home',svg('close'),'round red','回到领地')+'</div>'+
    wallet(coins)+tabHtml+'<div class="sheet-main">'+guideOnPage(s,p)+html+'</div>'+(foot?'<div class="sheet-foot">'+foot+'</div>':'')+'</section>'
  layer.dataset.frame=layer.firstElementChild.dataset.site?'site':'own'
  layer.hidden=false
  $('.sheet-main').scrollTop=restore
  nextPointer(s,layer,p)
  motion.page(layer.firstElementChild,previous,transition)
  town.inert=true
}
function refresh(){
  if(battleUI)return
  if(stack.length===0){town.inert=false;drawHome()}
  else paint($('.sheet-main')?.scrollTop||0)
}
function commit(update=true){
  save(true)
  if(update)refresh()
}
function hideDialog(){
  ceremony.skip()
  if(!popup.hidden)motion.uncover(stack.length?layer:town)
  popup.hidden=true;popup.replaceChildren();dialogActions=[]
  layer.inert=false;town.inert=!!stack.length
}
function showDialog(title,html,actions=[['知道了','',null]],cls=''){
  clearTimeout(toastTimer);$('#toast').classList.remove('show')
  ceremony.skip()
  dialogActions=actions
  popup.hidden=false;town.inert=true;layer.inert=true
  popup.innerHTML='<section role="dialog" aria-modal="true" aria-label="'+esc(title)+'" class="dialog '+cls+'">'+
    '<div class="sheet-top"><span></span><h2>'+esc(title)+'</h2>'+action('dismiss',svg('close'),'round red','关闭弹窗')+'</div>'+
    '<div class="dialog-main">'+html+(actions.length?flex(actions.map(([label,style],i)=>btn('response:'+i,label,style)).join(''),'actions'):'')+'</div></section>'
}
function ask(title,html,okLabel,fn){showDialog(title,html,[['取消','dark'],[okLabel,'',fn]])}
function promptText(title,desc,value,maxLength,callback){
  const text=Number(maxLength)>80
  const input=text?'<textarea id="request-value" rows="5" maxlength="'+maxLength+'">'+esc(value)+'</textarea>':'<input class="wide-input" autocapitalize="off" id="request-value" type="text" maxlength="'+maxLength+'" value="'+esc(value)+'">'
  showDialog(title,note(esc(desc))+input,[['取消','dark'],['确定','',(_,v)=>callback(v)]])
  $('#request-value').focus();$('#request-value').select()
}
function sparkles(x,y,count=13){
  if(prefersQuiet(s))return
  for(let i=0;i<count;i++){
    const star=document.createElement('i')
    star.className='spark';star.style.cssText='left:'+x+'px;top:'+y+'px'
    fx.appendChild(star)
    const angle=Math.random()*Math.PI*2,r=25+Math.random()*60
    const anim=star.animate([{transform:'scale(.5)',opacity:0},{opacity:.98,offset:.12},{transform:'translate('+Math.cos(angle)*r+'px,'+Math.sin(angle)*r+'px) rotate(145deg) scale(.48)',opacity:0}],{duration:420+Math.random()*390,easing:'ease-out'})
    anim.onfinish=()=>star.remove()
  }
}
function showLoot(title,items,extra='',actions,heroId=null,pack=null){
  const grade=heroId===null?bestQuality(items):HERO_QUALITY[heroId]
  const scene=welcomeArt(heroId,pack,grade)
  showDialog(title,scene+rewards(items,true)+extra,actions,'received')
  ceremony.present(pack?'delivery':heroId!==null?'companion':'loot',grade,heroId!==null,!pack&&heroId!==null?[heroId]:null)
}
function open(key,tab,i){
  stopPress()
  fx.replaceChildren()
  $('#toast').classList.remove('show')
  if(!popup.hidden)hideDialog()
  if(!W.unlocked(s,key)){
    const [gate,label,pic]=FEATURES[key]
    showDialog(label+'尚未开放',img(pic,'large-info')+note(lockedText(s,key),'center')+
      bar(s.stage,gate,'已通过 '+s.stage+' / '+gate+' 关'),[['返回','dark'],['前往出征','',()=>open('story')]])
    return
  }
  if(activePage())activePage().position=$('.sheet-main')?.scrollTop||0
  const same=activePage()?.key===key
  // 物品返回时保留军令草稿与分栏滚动，并区分“未指定”和明确的第 0 项。
  const p=same&&key==='army'?activePage():{key}
  p.tab=Number(tab)||0
  p.i=i==null&&same&&key==='army'?p.i:Number(i)||0
  if(key==='watch'&&tab==null)p.tab=Math.floor((s.watch.active?.id??s.watch.focus)/4)
  if(key==='story'&&p.i>0)p.replay=p.i
  if(key==='dragon'&&tab==null)p.tab=s.dragon
  if(key==='tasks'&&tab==null&&!W.mission(s).ready&&W.chestReady(s))p.tab=1
  if(activePage()?.key===key)stack.pop()
  if(stack.length>=15)stack.shift()
  stack.push(p);paint(0,'open')
}
function leaveHome(){
  hideDialog();stack=[];town.inert=false;paint()
}
function back(){
  if(details.hide())return
  if(battleUI){battleUI.back();return}
  if(!popup.hidden){hideDialog();return}
  stack.pop();town.inert=!!stack.length
  paint(activePage()?.position||0,'back')
}
let batchRemaining=0,batchTimer=0
function heatDisplay(){
  for(const el of all('[data-flame]')){
    const t=fireTimer(s)
    if(el.textContent!==t)el.textContent=t
  }
  for(const el of all('[data-bag="firepot"]'))el.textContent=fmt(s.bag.firepot)
  const button=$('.forge-btn')
  if(!button)return
  button.classList.toggle('cold',!s.bag.firepot)
  const captain=$('.pico-talk span')
  if(captain&&s.mission===0&&!W.mission(s).ready)captain.textContent=s.bag.firepot?'点下方铁砧，铸出第一把剑。':'炉火用完了，来喝杯热茶。'
  const title=button.querySelector('.smelt-word')
  if(title)title.textContent=batchRemaining?'停止 · '+batchRemaining:!s.bag.firepot?'补充炉火':'采集锻造'
}
function stopPress(){
  if(!batchRemaining&&!batchTimer)return
  clearTimeout(batchTimer);batchTimer=batchRemaining=0;heatDisplay();save()
}
function orders(key,n){
  const h=s.harbor
  if(key==='reserve'&&reserveOptions.includes(n))h.reserve=n
  else if(key==='batch'&&CHAIN.includes(n)&&n<=maxChain(s))h.batch=n
  else if(key==='boss')h.stopBoss=!h.stopBoss
  else if(key==='start'){
    const count=pressSize(s,n)
    if(!count){
      if(!s.bag.firepot)open('furnace')
      else toast('已达到炉火保留量，调低预留量后再试。')
      return
    }
    stopPress();leaveHome();batchRemaining=count
    function run(){
      if(document.hidden||activePage()||battleUI||!popup.hidden||s.bag.firepot<=s.harbor.reserve){stopPress();return}
      changeDay()
      batchRemaining--
      if(!harvest('plain')){stopPress();return}
      if(batchRemaining)batchTimer=setTimeout(run,prefersQuiet(s)?225:375)
      else{batchTimer=0;save();heatDisplay();toast('已完成 '+count+' 次采集锻造')}
    }
    run();return
  }else return
  commit()
}
function harvest(k,e){
  const box=root.getBoundingClientRect()
  const x=W.clamp((e?.clientX||box.left+box.width/2)-box.left,45,box.width-45)
  const y=W.clamp((e?.clientY||box.top+box.height*.55)-box.top,80,box.height-55)
  const before=W.level(s)
  const items=W.harvest(s,k)
  if(!items){open('furnace');return false}
  heatDisplay()
  const plan=nextForge(s)
  const forged=progressForge(s)
  if(!stack.length){
    patrol.attack()
    $('.forge-progress').innerHTML=forgeMeter(s)
    if(forged>=0){
      $('.gear-strip').innerHTML=gearStrip(s);patrol.refresh()
      const tile=all('.gear-strip .equip-tile')[forged]
      ceremony.temper(tile,plan.rank,plan.promote)
      if(plan.promote&&!prefersQuiet(s)){
        $('#toast').classList.remove('show')
        ceremony.promote(s,forged,plan.rank)
      }else toast(forged===6?'当前部位已满级，回收 1 精铁':(plan.promote?'升阶 · ':'')+slotTitle(s,forged)+'　Lv.'+s.chronicle.armor[forged]+'　已装备',1300)
      $('.forge-btn img').src=asset(kilnPic(s))
      $('.forge-btn').dataset.level=shopLevel(s)
    }
  }else if(activePage()?.key==='kit'){
    refresh()
    if(forged>=0)ceremony.temper(all('.gear-book .equip-tile')[forged],plan.rank,plan.promote)
    if(plan.promote&&forged>=0)ceremony.promote(s,forged,plan.rank)
  }
  if(forged>=0){sound(forged===6?'loot':'temper');if(plan.promote)save()}
  advanceEvent(s,'taps')
  topNumbers(s);updateMission();delayedSave()
  if(W.level(s)>before&&$('#hud'))$('#hud').innerHTML=topBar(s)
  else if(forged>=0)$('#hud-power').innerHTML=img('swords')+fmt(W.force(s))
  if(W.level(s)>before)toast('领主提升到 '+W.level(s)+' 级')
  const frag=document.createDocumentFragment()
  const entries=Object.entries(items)
  const small=prefersQuiet(s)
  entries.forEach(([key,n],i)=>{
    const token=document.createElement('span');token.className='float-item';token.innerHTML=img(key)+'+'+n
    token.style.left=W.clamp(x+(i-(entries.length-1)/2)*61,36,box.width-36)+'px'
    token.style.top=(y-(i%2)*24)+'px'
    frag.appendChild(token)
    setTimeout(()=>token.remove(),small?550:1050)
  })
  while(fx.childElementCount>85)fx.firstElementChild.remove()
  fx.appendChild(frag);sparkles(x,y,6);sound('gather')
  return true
}
function resource(k){details.show(k)}
function pointAt(to='farm'){
  const el=$('.forge-btn')
  toast('点击战场或下方「采集锻造」获取资源。',2400)
  el?.classList.add('point-at')
  setTimeout(()=>el?.classList.remove('point-at'),3400)
}
function go(k){
  if(k==='gather'){leaveHome();pointAt()}
  else open(k)
}
function lacking(costs){
  const k=Object.keys(costs).find(k=>s.bag[k]<costs[k])
  if(!k){toast('暂时无法进行此操作');return}
  const gap=costs[k]-s.bag[k]
  const gather=['coin','food','wood'].includes(k)
  showDialog(ITEMS[k]+'不足',img(k,'large-info')+note('还需 '+fmt(gap)+' '+ITEMS[k])+note(resourceHint(k)),[
    [gather?'前往采集':'查看来源','blue',()=>gather?go('gather'):resource(k)],
    [k==='gem'?'前往商城':'兑换物资','',()=>open('shop',k==='gem'?2:3)]
  ])
}
function buy(id){
  const p=PACKS.find(p=>p.id===id),before=W.force(s),r=W.purchase(s,id)
  if(!r){toast('已领取该权益');return}
  commit()
  let extra=''
  if(r.up)extra+=note('VIP 升至 '+W.vip(s)+' 级，特权奖励可领取。','good')
  if(id==='month')extra+=note('含今日 100 星珀，领取期共 30 天。')
  if(id==='fund')extra+=note('王城每 2 级可领 300 星珀，至 40 级。')
  if(id==='pass')extra+=note('进阶栏已开启，过往奖励可补领。')
  if(id==='auto')extra+=note('已永久开启自动采集 · 每秒入库')+loot(W.rate(s),'center')
  if(W.force(s)>before)extra+=note('战力 +'+num(W.force(s)-before),'good')
  extra+=note('体验领取 · 无真实扣费')
  const buttons=[['收下','dark']]
  if(id==='auto')buttons.push(['返回领地','',leaveHome])
  else if(id==='first')buttons.push(['查看米娅','',()=>open('hero',0,2)])
  else if(id==='pass')buttons.push(['查看战令','',()=>open('pass')])
  else if(r.up)buttons.push(['领取特权','',()=>open('vip')])
  showLoot(p.name+'已到账',r.items,extra,buttons,r.hero?2:null,p)
}
function changeStat(fn,label,tone='upgrade'){
  const before=W.force(s)
  fn()
  const diff=W.force(s)-before
  commit();sound(tone)
  toast(label+(diff?'　战力 '+(diff>0?'+':'')+num(diff):''))
}
function up(kind,i,n){
  const f=W.upgradeInfo(s,kind,i)
  if(!f.available){if(!W.can(s,f.cost))lacking(f.cost);else toast('已达当前培养上限');return}
  const old=W.force(s)
  const done=W.upgrade(s,kind,i,n)
  if(!done)return
  commit()
  const msg=(kind==='stars'?'升至 '+(f.lv+done)+' 星':kind==='dragons'&&!f.lv?'唤醒 '+DRAGONS[i].name:'升至 Lv.'+(f.lv+done))+'　'
  const gain=W.force(s)-old
  if(kind==='dragons'&&!f.lv){
    const dragon=DRAGONS[i],grade=[5,2,1][i]
    showDialog('巨龙苏醒','<div class="ceremony-stage recruit"><div class="final-art"><div class="arrival dragon-arrival rarity-'+grade+'">'+
      img('drake'+i,'arrival-paint',dragon.name)+'<div class="arrival-copy"><span>'+dragon.element+'巨龙</span><b>'+dragon.name+'</b><p>'+img(dragon.icon)+dragon.skill+'</p></div></div></div></div>'+note(dragon.desc),
      [['稍后出战','dark'],['立即出战','',()=>changeStat(()=>s.dragon=i,dragon.name+'出战')]],'received')
    ceremony.present('companion',grade)
    return
  }
  if(kind==='keep'){
    showDialog('王城升级',img('crown','large-info')+'<h2>Lv.'+s.keep+'</h2>'+note('全军战力 +'+num(gain),'good')+note('编制上限 '+W.teamCap(s)+' 人 · 英雄上限 '+W.heroCap(s)+' 级'),
      [['继续建设','dark'],['训练士兵','',()=>open('army')]])
    sparkles(root.clientWidth/2,root.clientHeight*.45,20)
  }else toast(msg+(gain?'战力 +'+num(gain):'培养成功'))
  sound('upgrade')
}
function train(i,n){
  if(n>0)n=Math.min(n,W.teamCap(s)-W.troopCount(s))
  const old=W.force(s)
  if(!W.train(s,i,n)){if(n>0)lacking(W.mul(TROOPS[i].cost,n));return}
  if(n>0)advanceEvent(s,'trained',n)
  commit()
  sound('upgrade')
  toast(n>0?TROOPS[i].name+' +'+n+'　战力 +'+fmt(W.force(s)-old):'已遣返，训练材料全部返还。',1250)
}
function fill(){
  const before=W.troopCount(s),old=W.force(s)
  const allowed=TROOPS.filter(t=>t.gate<=s.stage)
  const order=[0,1,0,1,3,2,4,5].filter(i=>i<allowed.length)
  for(let i=before;i<W.teamCap(s);i++){
    const k=order[i%order.length]
    if(!W.train(s,k,1)&&!allowed.some(t=>W.train(s,t.id,1)))break
  }
  const added=W.troopCount(s)-before
  if(!added){lacking(TROOPS[0].cost);return}
  advanceEvent(s,'trained',added);commit();sound('upgrade')
  toast('新增 '+added+' 名士兵　战力 +'+fmt(W.force(s)-old))
}
function pickHero(i){
  if(s.team.length>=W.slots(s)&&!s.team.includes(i)){
    showDialog('选择替换对象',note('将 '+HEROES[i].name+' 加入阵容，换下哪位英雄？')+flex(s.team.map((id,slot)=>action('replace:'+slot+':'+i,portrait(id)+'<b>'+HEROES[id].name+'</b>','swap-hero')).join(''),'center'),[])
  }else if(s.team.length===1&&s.team.includes(i))toast('至少保留一名上阵英雄。')
  else changeStat(()=>W.toggleHero(s,i),s.team.includes(i)?'已下阵':'已上阵')
}
function changeDay(){
  const t=W.tick(s)
  if(t.changed)ensureEvent(s)
  return t
}
function launch(mode,options={}){
  if(battleUI)return
  stopPress()
  hideDialog();changeDay()
  const b=mode==='raid'&&options.replayOnly?new Battle({mode:'raid',n:options.n,player:options.player,seed:options.seed,auto:true}):beginBattle(s,mode,options)
  if(!b){toast('该挑战尚未开放');return}
  const limit=options.chainLeft??(mode==='story'&&!options.replay?Math.max(0,chainCount(s)-1):0)
  const chainLeft=mode==='story'&&s.harbor.stopBoss&&W.stageInfo(b.n+1).boss?0:limit
  if(activePage())activePage().position=$('.sheet-main')?.scrollTop||0
  layer.hidden=true;town.hidden=true;field.hidden=false;fx.replaceChildren()
  $('#toast').classList.remove('show')
  music.play('battle');save()
  let result=null
  battleUI=mountBattle({battle:b,state:s,chainLeft,sound,toast,replay:!!options.replayOnly,save,
    settle:()=>{
      if(options.replayOnly)return null
      if(result)return result
      changeDay()
      result=settle(s,b)
      if(result){
        if(b.mode!=='arena')advanceEvent(s,'kills',b.kills)
        if(b.won)advanceEvent(s,'wins')
        if(mode==='tower'&&b.won)advanceEvent(s,'tower')
        if(mode==='travel'&&b.won&&!s.travel)advanceEvent(s,'trips')
        if(mode==='raid')advanceEvent(s,'raids')
        if(mode==='arena')advanceEvent(s,'duels')
        if(mode==='rush')advanceEvent(s,'rush')
        save(true)
      }
      return result
    },
    leave:kind=>{
      if(!battleUI)return
      battleUI.destroy();battleUI=null;field.hidden=true;field.replaceChildren()
      town.hidden=false
      if((kind==='auto'||kind==='next')&&result?.first){
        if(activePage()?.key==='story')delete activePage().replay
        launch('story',{chainLeft:kind==='auto'?Math.max(0,chainLeft-1):undefined});return
      }
      if(kind==='retry'&&!options.replayOnly&&(mode!=='arena'||options.source==='practice')&&(mode!=='travel'||s.travel)){
        launch(mode,{...options,chainLeft:0});return
      }
      music.play('town')
      if(kind==='home')leaveHome()
      else{
        if(activePage()?.key==='story'&&result?.first)delete activePage().replay
        paint(activePage()?.position||0)
      }
      save()
    }
  })
}
function downloadSave(){
  save(true)
  if(device){device.save(JSON.stringify(s),s.stage);return}
  const url=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}))
  const a=document.createElement('a')
  a.download='小小战争-'+new Date().toISOString().slice(0,10)+'-'+s.stage+'.json'
  a.href=url;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)
  toast('已生成存档文件，联机身份不随档案导出。')
}
async function importSave(file){
  if(!file)return
  try{
    if(file.size>1_000_000)throw Error()
    const data=decodeSave(await file.text())
    ask('读取存档',note(esc(data.name)+' · Lv.'+W.level(data)+' · 已通关 '+data.stage+' 关')+note('读取后会替换当前本机进度。当前联机身份不会更换。'),'确认读取',()=>{
      s=data;attachGuild();changeDay();ensureEvent(s);save(true);reduced();music.sync();leaveHome();toast('存档已读取。')
    })
  }catch{toast('文件无效，当前进度已保留。')}
}
if(device){
  root.classList.add('app-android')
  window.portRead=bytes=>{
    try{
      const data=decodeBytes(bytes)
      importSave({size:data.length,text:async()=>data})
    }catch{toast('无法识别存档，当前进度已保留。')}
  }
  window.portSleep=()=>{save(true);window.dispatchEvent(new Event('blur'))}
  window.portBack=()=>{
    save(true)
    if(!battleUI&&popup.hidden&&!stack.length&&!details.active())return false
    back()
    return true
  }
}
function launchSky(p){
  if(battleUI||p?.key!=='sky')return
  const {r,dragon}=entryOf(s,p)
  const f=startFlight(s,r.id,dragon)
  if(!f){toast('该航站或搭档尚未开放');return}
  p.position=$('.sheet-main')?.scrollTop||0
  layer.hidden=true;town.hidden=true;field.hidden=false;fx.replaceChildren()
  $('#toast').classList.remove('show')
  music.play('skyward');save()
  battleUI=mountFlight({root:field,s,f,sound,save,settle:()=>{
    changeDay()
    const reward=settleFlight(s,f)
    save(true)
    return reward
  },leave:kind=>{
    battleUI.destroy();battleUI=null;field.hidden=true;field.replaceChildren();town.hidden=false
    if(kind==='retry'||kind==='next'){
      p.pick??={};p.pick[p.tab]=r.i+(kind==='next'?1:0)
      launchSky(p);return
    }
    music.play('town');paint(p.position);save()
  }})
}
function launchWatch(p,id){
  if(battleUI||p?.key!=='watch')return
  const run=startWatch(s,id,s.watch.active?.pilot??s.watch.pilot)
  if(!run){toast('这个断点无法重放，请先放弃本局再出发。');return}
  p.tab=Math.floor(id/4);p.night=id
  layer.hidden=true;town.hidden=true;field.hidden=false;fx.replaceChildren()
  $('#toast').classList.remove('show')
  music.play('battle');save(true)
  battleUI=mountWatch({root:field,s,b:run,save,sound,leave:kind=>{
    battleUI.destroy();battleUI=null;field.hidden=true;field.replaceChildren();town.hidden=false
    if(kind==='next'||kind==='retry'){
      s.watch.active=null
      launchWatch(p,id+(kind==='next'?1:0));return
    }
    music.play('town');paint(0,'back');save(true)
  }})
}
function launchRampart(p,id){
  if(battleUI||p?.key!=='rampart')return
  p.position=$('.sheet-main')?.scrollTop||0
  layer.hidden=true;town.hidden=true;field.hidden=false;fx.replaceChildren()
  $('#toast').classList.remove('show')
  music.play('battle');save()
  battleUI=mountRampart({root:field,s,id,save,sound,leave:(kind,nextId)=>{
    battleUI.destroy();battleUI=null;field.hidden=true;field.replaceChildren();town.hidden=false
    if(kind==='next'||kind==='retry'){launchRampart(p,nextId);return}
    music.play('town');paint(p.position);save()
  }})
}
function launchHunt(p,film=null){
  if(battleUI||p?.key!=='hunt'||(!film&&!s.hunt.active))return
  const ref=film||s.hunt.active
  const focus=id=>{p.boss??={};p.tab=Math.floor(id/3);p.boss[p.tab]=id}
  focus(ref.id)
  layer.hidden=true;town.hidden=true;field.hidden=false;fx.replaceChildren()
  $('#toast').classList.remove('show')
  music.play('battle');save()
  battleUI=mountHunt({root:field,s,film,save,sound,leave:(kind,id)=>{
    battleUI.destroy();battleUI=null;field.hidden=true;field.replaceChildren();town.hidden=false
    if(kind==='again'&&film){launchHunt(p,film);return}
    if(kind==='next'||kind==='retry'){
      if(enterHunt(s,id+Number(kind==='next'),ref.hero,ref.dragon,ref.style)){
        save(true);launchHunt(p);return
      }
    }
    music.play('town');paint();save()
  }})
}
function launchRace(p,watch=false,last=null){
  if(battleUI||p?.key!=='race')return
  const {route,pilot,target}=raceEntry(s,p)
  const opponent=last&&sameCourse(last,route)?last:target
  const f=watch?replayOf(opponent):startRace(s,route.id,pilot)
  if(!f){toast('该航线或录影暂不可用');paint();return}
  p.position=$('.sheet-main')?.scrollTop||0
  layer.hidden=true;town.hidden=true;field.hidden=false;fx.replaceChildren()
  $('#toast').classList.remove('show')
  music.play('skyward');save()
  battleUI=mountRace({root:field,s,f,sound,save,opponent:watch?null:opponent,rival:watch?null:replayOf(opponent),settle:()=>{
    changeDay()
    const result=finishRace(s,f)
    save(true)
    return result
  },leave:kind=>{
    battleUI.destroy();battleUI=null;field.hidden=true;field.replaceChildren();town.hidden=false
    if(kind==='board'){music.play('town');paint(p.position);save();open('regatta');return}
    if(kind==='watch'&&sameCourse(f,raceEntry(s,p).route)){launchRace(p,true,f);return}
    if(kind==='retry'){launchRace(p,false,watch?f:null);return}
    music.play('town');paint(p.position);save()
  }})
}
async function act(str,e){
  const [a,k,j,z]=str.split(':'),i=+k,d=+j,p=activePage()
  if(a==='social'){await social.handle(...str.split(':').slice(1));return}
  if(a==='open')open(k,j,z)
  else if(a==='back')back()
  else if(a==='home')leaveHome()
  else if(a==='skipShow')ceremony.skip()
  else if(a==='dismiss')hideDialog()
  else if(a==='response'){
    const cb=dialogActions[i]?.[2],value=$('#request-value')?.value
    hideDialog()
    if(cb)await cb(e,value)
  }
  else if(a==='tab'&&p&&Number.isInteger(i)&&i!==p.tab){
    p.tabScroll??={}
    p.tabScroll[p.tab]=$('.sheet-main')?.scrollTop||0
    p.tab=i;paint(p.tabScroll[i]||0,'tab')
  }
  else if(a==='gather'){
    if(batchRemaining){stopPress();toast('已暂停连锻')}
    else harvest(k,e)
  }
  else if(a==='orders')orders(k,d)
  else if(a==='fuel'){
    const goods=refuel(s,i)
    if(!goods){if(fuels[i])lacking(fuels[i][6]);return}
    commit();showLoot(fuels[i][1],goods,note('现有 '+s.bag.firepot+' 炉火，储量上限 '+fireCap(s)+'。'))
  }
  else if(a==='quick'){harvest(k,e);topNumbers(s)}
  else if(a==='go')go(k)
  else if(a==='coach')coachAction(s,p,k,d,{commit,refresh,act,toast,sound,showLoot,save})
  else if(a==='guide')go(W.mission(s).go)
  else if(a==='resource')resource(k)
  else if(a==='peek')details.show(k+':'+d)
  else if(a==='buy')buy(k)
  else if(a==='claim'){
    const r=W.claim(s,k,d)
    if(!r)return
    commit()
    const next=W.mission(s)
    const buttons=k==='mission'?[['收下','dark'],[next.ready?'连领奖励':next.locked?'先过 '+W.stageTag(next.gate):'前往下一步','',()=>act('coach:lead')]]:undefined
    showLoot(k==='mission'?'任务完成':k==='vip'?'特权奖励':'获得奖励',r,k==='mission'?note('下一步 · '+next.name+(next.locked?'　先通关 '+W.stageTag(next.gate):'')):'',buttons)
  }
  else if(a==='exchange'){
    const r=W.exchange(s,i,d)
    if(!r){const entry=EXCHANGE[i];lacking({[entry[3]]:entry[4]*d});return}
    commit();showLoot('兑换完成',r)
  }
  else if(a==='festival'){
    const gains=claimEvent(s,i);if(gains){commit();showLoot('庆典奖励',gains)}
  }
  else if(a==='up')up(k,d,+z||1)
  else if(a==='train')train(i,d)
  else if(a==='fill')fill()
  else if(a==='formation')changeStat(()=>s.formation=i,'阵型已采用')
  else if(a==='preset'){
    if(k==='load'){
      if(!W.swapPreset(s,d)){toast('调整兵种所需物资不足。');return}
      commit();toast('已采用预设 '+(d+1))
    }else{
      const saveIt=()=>{W.savePreset(s,d);commit();toast('已保存预设 '+(d+1))}
      if(s.presets[d])ask('更新预设',note('要用当前阵容替换这套预设吗？'),'替换',saveIt)
      else saveIt()
    }
  }
  else if(a==='hero')open('hero',0,i)
  else if(a==='muster'&&p?.key==='army')handleMuster(s,p,k,d,{changeStat,refresh,toast,lacking,open})
  else if(a==='watch'&&p?.key==='watch')handleWatch(s,p,k,d,{open,showDialog,hideDialog,ask,refresh,save,toast,play:launchWatch})
  else if(a==='rampart'&&p?.key==='rampart')handleRampart(s,p,k,d,{open,showDialog,hideDialog,ask,refresh,save,toast,play:launchRampart})
  else if(a==='hunt')handleHunt(s,p,k,d,{open,showDialog,ask,hideDialog,refresh,save,play:launchHunt})
  else if(a==='air')handleRace(s,p,k,d,{open,showDialog,input:promptText,toast,refresh,save,start:launchRace})
  else if(a==='skyGuide')showDialog('巡空手册',manual())
  else if(a==='skyStop'&&p?.key==='sky'&&W.clamp(i,0,11)===i){
    p.pick??={};p.pick[p.tab]=i;refresh()
  }
  else if(a==='skyPilot'&&p?.key==='sky'&&DRAGONS[i]){
    if(!dragonBond(s,i))showDialog('搭档还在沉睡',note('通关 '+W.stageTag(DRAGONS[i].gate)+' 后，在龙巢消耗龙鳞唤醒'+DRAGONS[i].name+'。'),
      [['返回','dark'],['前往龙巢','',()=>open('dragon',i)]])
    else{p.pilot=i;refresh()}
  }
  else if(a==='skyStart')launchSky(p)
  else if(a==='arts'&&dragonBond(s,i))showDialog('巨龙之语',artsPanel(s,i),[],'bond-book')
  else if(a==='tune'&&switchArt(s,i,d)){
    hideDialog();commit();sound('upgrade')
    toast(DRAGONS[i].name+'已改用'+dragonBond(s,i).art.skill)
  }
  else if(a==='drakeArt'&&DRAGONS[i])showDialog(DRAGONS[i].element+'巨龙 · '+DRAGONS[i].name,img('drake'+i,'portrait-full',DRAGONS[i].name),[],'art-book')
  else if(a==='heroPlay'&&HEROES[i]){
    showDialog('英雄列传',welcomeArt(i,null,HERO_QUALITY[i]),[['返回名册','blue']],'received')
    ceremony.present('companion',HERO_QUALITY[i],true,[i],true)
  }
  else if(a==='art')showDialog(HEROES[i].title+' · '+HEROES[i].name,img('tale'+i,'portrait-full',HEROES[i].name),[],'art-book')
  else if(a==='line')pickHero(i)
  else if(a==='replace'){hideDialog();changeStat(()=>s.team[i]=d,'已替换')}
  else if(a==='hire'){
    if(!W.hire(s,i)){lacking({ticket:HEROES[i].cost});return}
    commit();showLoot('英雄加入',{},note(s.team.includes(i)?'已自动加入出战队伍。':'编制已满，可在名册中替换上阵。'),undefined,i)
  }
  else if(a==='activeDragon')changeStat(()=>s.dragon=i,DRAGONS[i].name+'出战')
  else if(a==='avatar'){s.avatar=i;commit();toast('头像已更新')}
  else if(a==='rename')promptText('领主改名','最多 10 个字符，请勿填写个人联系方式。',s.name,10,v=>{
    const name=cleanName(v)
    if(!name){toast('请输入有效昵称。');return}
    s.name=name;commit();toast('已更改领主名')
  })
  else if(a==='toggle'){
    if(k==='chain'&&!maxChain(s))return
    if(k==='auto'){
      if(!s.purchased.includes('auto'))return
      W.tick(s);s.auto=!s.auto;s.lastAuto=s.clock
      toast(s.auto?'采集管家已启动':'已暂停采集，点击管家可继续。')
    }else if(Object.hasOwn(s.settings,k)&&typeof s.settings[k]==='boolean'){
      s.settings[k]=!s.settings[k];reduced();music.sync()
    }
    commit()
  }
  else if(a==='sweep'){const r=W.sweep(s,i);if(r){commit();showLoot('扫荡完成',r)}}
  else if(a==='stage'&&p?.key==='story'&&Number.isInteger(i)&&i>=1&&i<=Math.ceil((s.stage+1)/20)*20){p.replay=i;refresh()}
  else if(a==='chapter'){p.replay=W.clamp(Math.floor(((p.replay||s.stage+1)-1)/20+i)*20+1,1,s.stage+1);paint()}
  else if(a==='voyage'||a==='embark'||a==='route')handleVoyage(s,p,a,k,d,{commit,refresh,showDialog,ask,toast,showLoot,launch,sound})
  else if(a==='museum')handleMuseum(s,p,k,d,{refresh,changeStat,showDialog,hideDialog,toast,open})
  else if(a==='fight')launch(k,d>0&&d<=s.stage?{replay:d}:{})
  else if(a==='export')downloadSave()
  else if(a==='import'){if(device)device.load();else $('#save-file').click()}
  else if(device&&a==='trial'&&[42,180].includes(i))device.preview(i)
  else if(device&&!fixedOrigin&&a==='lan')promptText('设置同服地址','仅连接可信的同一局域网。填入电脑扫码页的地址，端口默认 4173。留空切回单机。切换后将保存个人进度并重新启动。',address(),48,raw=>{
    try{selectHost(raw);save(true);social.stop();location.reload()}
    catch(err){toast(err.message)}
  })
  else if(p?.key==='rift')handleRift({s,p,commit,refresh,changeStat,showLoot,launch,ask},a,i,d)
  else handleExtra({s,commit,lacking,changeStat,open,showDialog,hideDialog,showLoot,toast,ceremony,refresh,p},a,k,j)
}
root.addEventListener('click',e=>{
  const button=e.target.closest('button[data-a]')
  if(!button||button.disabled||battleUI||(!popup.hidden&&!popup.contains(button)))return
  const str=button.dataset.a
  if(!str.startsWith('gather')&&!str.startsWith('quick'))sound('click')
  const update=changeDay()
  if(update.changed&&!str.startsWith('response')){save();refresh();toast('新一天的委托已刷新。');return}
  act(str,e).catch(err=>{console.error(err);toast('这次操作未完成，请重试。')})
})
root.addEventListener('input',e=>{
  const k=e.target.dataset.range
  if(!k)return
  s.settings[k]=+e.target.value/100;$('#vol-'+k).textContent=e.target.value+'%';music.sync();delayedSave()
})
root.addEventListener('change',e=>{
  if(e.target.id==='save-file'){importSave(e.target.files[0]);e.target.value=''}
  if(e.target.dataset.range==='sound')sound('loot')
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();back()}
  if(e.key==='Enter'&&e.target.id==='request-value'&&e.target.tagName==='INPUT'&&!e.isComposing)popup.querySelector('[data-a="response:1"]')?.click()
})
window.addEventListener('pagehide',()=>{save();fileCopy?.snapshot(s,true)})
function syncOnReturn(){
  const t=changeDay()
  if(t.changed||t.days){save(true);refresh()}
  else topNumbers(s)
  heatDisplay()
  if((t.elapsed>=60||t.days>0)&&Object.keys(t.items).length&&!battleUI&&popup.hidden&&!details.active())showLoot('欢迎回来',t.items,note((s.auto?'管家工作 '+Math.floor(t.elapsed/60)+' 分钟。':'')+(t.days?'月卡补领 '+t.days+' 天。':'')))
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stopPress();save();fileCopy?.snapshot(s,true)}
  else syncOnReturn()
})
function reset(){
  attachGuild();reduced();drawHome();syncOnReturn();ensureEvent(s)
  save(true)
  $('#boot').remove()
  if(loaded.fromTab)toast('已从当前页签恢复进度。关闭私密窗口前请导出存档。',4200)
  else if(loaded.restored)toast('已从上一个有效备份恢复。')
  else if(loaded.corrupt)toast('本机存档暂不可用，请从设置读取备份。',4200)
  social.start()
}
reset()
watchQuiet(()=>{
  reduced();patrol.refresh()
  if(prefersQuiet(s)){
    for(const anim of town.getAnimations({subtree:true}))if(!anim.animationName)anim.cancel()
    fx.replaceChildren()
  }
  if(!battleUI&&popup.hidden&&!details.active()&&activePage())refresh()
})
setInterval(()=>{
  if(document.hidden)return
  const t=changeDay()
  if(t.changed){save(true);if(popup.hidden&&!details.active())refresh();toast('委托和每日奖励已刷新。')}
  else if((dirty||s.auto)&&Date.now()-lastSave>=5000)save()
  if(!battleUI){
    if($('#return-time')&&s.chronicle.dispatch)$('#return-time').textContent=Math.max(0,Math.ceil((s.chronicle.dispatch.at-s.clock)/1000))
    if(s.auto||t.days||t.fire)topNumbers(s)
    heatDisplay()
    if(!activePage()&&$('#ticker')){
      const title=homeTicker()
      if($('#ticker').textContent!==title)$('#ticker').textContent=title
      const f=forceDisplay()
      if(f&&$('#hud-power').textContent!==f)$('#hud-power').innerHTML=img('swords')+f
    }
  }
},1000)
function forceDisplay(){return fmt(W.force(s))}
