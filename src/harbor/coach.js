import * as W from '../world.js'
import {FEATURES,CHAPTERS} from '../content.js'
import {img,action,btn,box,flex,head,note,loot,rewards,svg,tabs,bar,switcher} from '../ui.js'
import {lamps,growth,groveNames,logbook,nextChapter,primary,routeTarget,journalPrize} from './journal.js'

const how={
  army:['排兵布阵','训练后士兵自动入队。先补满编制，再去布阵，让盾卫和射手配合。','fill'],
  heroes:['点名招募','点开英雄画卷，查看技能与所需招募令。前期用希露照顾后排。','hero:1'],
  hero:['英雄列传','先招募再升级。队伍满时，点上阵可以指定换下谁。','hire:1'],
  realm:['城外采集','农场产粮，辉泉产辉露，下面还能伐木。每次用 1 炉火，同样推进锻造。','quick:wood'],
  castle:['王城扩建','升级王城可以训练更多士兵，也会提高英雄等级上限。','up:keep:0'],
  kit:['星铸工坊','采集 5 次按顺序强化一件。想优先提升某个部位，可以点装备后用精铁定向强化。','temper:0'],
  forge:['全军装备','选一种装备强化全队。优先锻造破晓剑，帮助快速清理小怪。','up:gear:0'],
  story:['战役行军','沿航路推进，圆点能看每关的敌人和物资。每第 5 关迎战首领。','fight:story'],
  adventure:['群岛航图','岛屿上标注的关卡就是解锁条件。往下滑还能找到猎场和飞行航线。','open:tower'],
  dispatch:['离港派遣','选一名英雄出航，计时结束后回这里领取，派遣期间照常作战。','dispatch:0'],
  tower:['无尽之塔','守住五波，战斗间隙从三种祝福中挑一种，只增强这一场。','fight:tower'],
  dragon:['龙巢','用龙鳞唤醒或升级。每次只能带一条龙，注意它的元素和招式。','up:dragons:0'],
  links:['英雄羁绊','集齐对应的伙伴后点亮羁绊。已激活的效果不要求他们同时上阵。'],
  arena:['竞技场','先演练阵容再参加对决。战斗自动进行，先手、站位和阵型更重要。'],
  guild:['公会','同服玩家可以共建、挑战首领、争夺据点。先查看公会再决定加入或创建。'],
  raid:['首领讨伐','45 秒内打出尽可能多的伤害，每日前 3 次结算，之后可以练习。','fight:raid'],
  research:['学院','用战术书研究科技。先选轮作提高产量，或列阵强化士兵。'],
  rush:['守卫矿车','优先拦下贴近矿车的敌人。每日前三场按消灭的数量结算。','fight:rush'],
  tasks:['每日委托','主线目标可接续领取，完成四份日常可领活跃宝箱。'],
  bag:['背包','点图标能查用途、库存和来源。切换图鉴可领取首次击败魔物的奖励。'],
  vault:['星穹典藏','先看下一页的藏品，再用旅程所得的印记入藏。星轨收藏馆里能安排佩戴。'],
  rift:['星门裂隙','注意星核的出现位置，切换契约调整挑战条件。'],
  event:['庆典','签到和活动各有一页。活动期间完成指定目标，按里程碑领取物资。'],
  legacy:['星脉','查看下一段养成目标，再配置长期资源。'],
  sky:['龙翼巡空','按住屏幕拖动飞行，躲开弹幕并接住沿途星章。'],
  race:['龙翼竞速','拖动控制位置，穿过风环中心可以获得更好成绩。每周另有一条新赛道。'],
  hunt:['破阵猎场','先看敌人瞄准哪一列，再走位反击，破韧时打出龙技。'],
  museum:['星轨收藏馆','触碰星点或左右滑动浏览。拥有的藏品常驻生效，佩戴和连成星座再添加成。'],
  travel:['云海远航','选中相通的航标，查看后续岔路与所得，再决定向哪出发。每次靠岸都会存档。'],
  furnace:['炉火驿站','炉火不够时可领热茶、烧炭，也可继续推主线。首通会补炉火。'],
  auto:['管家调度','调整预留量，设定连锻或连续出征。切走画面会停止连锻。']
}
const names=Object.keys(how)
const skipFloating=['sky','race','hunt','museum','travel','furnace','auto','rift','story']
export function coachHome(s){
  if(!s.harbor.hints||s.mission>=15)return ''
  const [line]=primary(s),q=W.mission(s)
  return '<aside class="pico-coach">'+action('open:pilot',img('pico'),'pico-guide','开启启航灯树')+
    action('coach:lead','<b>领航员 · 啾啾　'+(s.mission+1)+'/15</b><span>'+line+'</span>','pico-talk','前往当前目标')+
    action('coach:rest','跳过','pico-skip','暂时隐藏领航员')+'</aside>'
}
export function guideOnPage(s,p){
  const k=p.key,tip=how[k]
  if(!tip||!s.harbor.hints||s.harbor.noted.includes(k)||skipFloating.includes(k)||p.tab||s.mission>=15&&k==='hero')return ''
  return '<aside class="sheet-coach">'+img('pico')+'<div><b>啾啾 · '+tip[0]+'</b><p>'+tip[1]+'</p></div>'+action('coach:noted','明白','noted')+'</aside>'
}
export function nextPointer(s,container,page=null){
  container.querySelectorAll('.coach-focus').forEach(n=>n.classList.remove('coach-focus'))
  if(!s.harbor.hints||s.mission>=15)return
  const q=W.mission(s)
  let target
  if(!page){
    target=q.ready?'.mission':q.go==='gather'?(s.bag.firepot?'.forge-btn':'.fire-gauge'):q.go==='story'?'.challenge':
      q.go==='army'||q.go==='heroes'?'[data-a="open:'+q.go+'"]':'.mission'
  }else if(!q.ready){
    const key=page.key
    if(key===q.go||key==='hero'&&q.go==='heroes'){
      const item=key==='hero'?(s.heroes[page.i]?'up:heroes:'+page.i:'hire:'+page.i):how[key]?.[2]
      if(item)target='[data-a^="'+item+'"]:not(:disabled)'
    }
  }
  if(target)container.querySelector(target)?.classList.add('coach-focus')
}
const pos=[[26,33],[71,31],[49,23],[12,50],[87,49],[34,53],[63,52],[25,73],[74,72]]
function tree(s,p){
  const all=lamps(s),stage=growth(s)
  const t=all[p.sel]||all.find(q=>!q.done&&q.ready)||all.find(q=>!q.done)||all[8]
  const sky='<div class="grove-scene season-'+stage+'">'+img('garden'+stage,'grove-paint')+
    '<div class="grove-shade"></div>'+W.arr(14,i=>'<i style="--i:'+i+';left:'+(7+17*i%88)+'%;bottom:'+(2+23*i%70)+'%"></i>').join('')+
    '<div class="grove-sign"><strong>'+groveNames[stage]+'</strong><small>已点亮 '+s.harbor.lights.length+' / 9</small></div>'+
    all.map((item,i)=>action('coach:look:'+i,'<span style="--i:'+i+'">'+img('lantern'+i)+'</span><small>'+(item.done?'已亮':item.ready?'点灯':(i+1))+'</small>',
      'grove-light '+(item.done?'lit':item.ready?'active':'dim')+(item===t?' chosen':''),item.title).replace('<button','<button style="left:'+pos[i][0]+'%;top:'+pos[i][1]+'%"')).join('')+'</div>'
  return sky+'<section class="grove-page">'+flex(img('lantern'+t.id)+'<div class="grow"><small>第 '+(t.id+1)+' 盏 · '+t.label+'</small><b>'+t.title+'</b></div>'+
    '<span>'+t.value+' / '+t.need+'</span>')+note(t.hint)+flex(loot(t.reward,'grow')+
      btn(t.done?routeTarget(s,t):t.ready?'coach:lamp:'+t.id:routeTarget(s,t),t.done?'重访':t.ready?'点灯':'前往',t.ready&&!t.done?'shine':'blue'))+'</section>'
}
function logs(s,p){
  const i=p.chapter??nextChapter(s),ch=CHAPTERS[i],rows=logbook(s,i)
  return '<div class="log-mural">'+img(ch.field)+flex(action('coach:chapter:-1',svg('left'),'round','前一章',!i)+
    '<div><small>航海日志　'+(i+1)+' / '+CHAPTERS.length+'</small><h2>'+ch.name+'</h2></div>'+
    action('coach:chapter:1',svg('right'),'round','后一章',i===CHAPTERS.length-1),'spread')+'<p>'+ch.story+'</p></div>'+
    head('旅程的三枚印章',s.harbor.orders.length+' / 36')+
    (!rows[0].allowed?note('通关 '+W.stageTag(i*20)+' 后可以领取这一章的奖励。'):'')+
    rows.map((t,j)=>'<article class="log-entry '+(t.done?'sealed':'')+'">'+img(t.done?'waxseal':FEATURES[t.to]?.[2]||'scribe')+
      '<div><b>'+t.title+'</b><small>'+t.label+'　'+t.value+' / '+t.need+'</small>'+bar(t.value,t.need)+loot(t.reward)+'</div>'+
      (t.done?'<em>已盖印</em>':btn(!t.allowed?'open:story':t.ready?'coach:log:'+t.id:routeTarget(s,t),!t.allowed?'出征':t.ready?'盖印':'前往',t.ready?'sm':'sm blue'))+'</article>').join('')+
    note('每章三项记录，达成后可以随时回来盖印。出征不会被未完成的日志拦住。')
}
function help(s){
  return '<section class="learn-lead">'+img('pico')+'<div><b>随行领航员</b><p>首程 15 项引导，首次到访会有提示。</p></div>'+switcher('coach:toggle',s.harbor.hints)+'</section>'+
    flex(btn('coach:lead',W.mission(s).ready?'领取当前主线':'前往当前主线','wide'))+
    head('领航笔记','看完可直接前往')+
    names.filter(k=>k!=='hero').sort((a,b)=>(FEATURES[a]?.[0]||0)-(FEATURES[b]?.[0]||0)).map(k=>{
      const [n,name,pic]=FEATURES[k]||[0,how[k][0],'guidebook']
      return action('open:'+k,img(pic)+'<div><b>'+name+(n>s.stage?' · '+W.stageTag(n)+' 后开放':'')+'</b><small>'+how[k][1]+'</small></div>'+svg('right',16),'source-path')
    }).join('')
}
export const pilotPanel=(s,p)=>({title:'啾啾的启航志',wallet:false,tabs:['港湾灯树','航海日志','功能指引'],
  html:p.tab===0?tree(s,p):p.tab===1?logs(s,p):help(s),
  foot:p.tab===0?flex(btn('coach:toggle',s.harbor.hints?'隐藏领航员':'叫回领航员','blue grow')+btn('coach:lead',W.mission(s).ready?'领取主线':'继续主线','grow')):''})
export function coachAction(s,p,k,d,{commit,refresh,act,toast,sound,showLoot,save}){
  if(k==='lead'){act(primary(s)[1]);return}
  if(k==='rest'||k==='toggle'){
    s.harbor.hints=k==='rest'?false:!s.harbor.hints
    commit();toast(s.harbor.hints?'啾啾重新随行':'点「灯树」可以随时叫回领航员。');return
  }
  if(k==='noted'&&p&&how[p.key]){
    if(!s.harbor.noted.includes(p.key))s.harbor.noted.push(p.key)
    save();refresh();return
  }
  if(!p||p.key!=='pilot')return
  if(k==='look'){p.sel=d;refresh();sound('click');return}
  if(k==='chapter'){p.chapter=W.clamp((p.chapter??nextChapter(s))+d,0,CHAPTERS.length-1);refresh();return}
  const step=growth(s),t=journalPrize(s,k,d)
  if(!t)return
  delete p.sel;commit()
  const bloom=growth(s)>step
  showLoot(k==='log'?'航海日志 · 盖印':bloom?groveNames[growth(s)]:'点亮了第 '+(d+1)+' 盏灯',t,
    k==='lamp'?'<div class="light-up">'+img('garden'+growth(s))+img('lantern'+d)+'</div>':'')
}
