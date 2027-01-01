import {img,svg,action,btn,head,esc,bar,loot,flex,note,asset} from '../ui.js'
import {FEATURES,DAILIES,LOGIN,QUESTS} from '../content.js'
import {markPreview} from '../chronicle.js'
import {targets,calendar,milestones,festivalPrize,ensureEvent,dateString} from '../ops.js'
import {chestReady,stageTag,mission,readyDaily,unlocked,dailyChest} from '../world.js'
import {landmark,place} from './scenes.js'

const count=(n,limit)=>Math.min(n||0,limit)+' / '+limit
const future=s=>Object.entries(FEATURES).filter(([,v])=>v[0]>s.stage).sort((a,b)=>a[1][0]-b[1][0])
const journeyIcons={gather:'anvil0',army:'u0',heroes:'h1',story:'rally',castle:'crown',tower:'shield',dragon:'u6'}
function storyline(s){
  const q=mission(s),unseen=future(s)
  const [art,,actor]=place(q.target)
  const path='<div class="course-steps">'+Array.from({length:5},(_,j)=>{
    const id=Math.max(0,s.mission-2)+j
    const [, , ,site]=QUESTS[id]||[0,0,0,'story']
    const label=QUESTS[id]?.[0]||'通关 '+stageTag((id-QUESTS.length+4)*5)
    const done=id<s.mission
    return action(id===s.mission?'guide':'go:'+(unlocked(s,site)?site:'story'),
      '<span>'+img(journeyIcons[site]||place(site)[2])+(done?'<i>'+svg('check',12)+'</i>':'')+'</span><small>'+(id===s.mission?'当前':'第 '+(id+1)+' 步')+'</small>',
      'course-seal'+(done?' done':id===s.mission?' current':''),label)
  }).join('')+'</div>'
  return '<section class="commission" style="--mural:url('+asset(art)+')">'+
    '<div><small>主线 · 第 '+(s.mission+1)+' 个目标</small><h2>'+q.name+'</h2>'+
    '<p>'+(q.ready?'委托完成，领取军需。':q.locked?'先通过 '+stageTag(q.gate)+'，开放'+FEATURES[q.target][1]+'。':q.go==='gather'?'点击铁砧，采集与锻造同时进行。':'前往'+(FEATURES[q.go]?.[1]||'战役')+'完成目标。')+'</p></div>'+
    img(journeyIcons[q.target]||actor,'commission-actor')+'</section>'+
    '<section class="mission-grant">'+bar(q.current,q.total,count(q.current,q.total))+loot(q.reward)+
    btn(q.ready?'claim:mission':'guide',q.ready?'领取奖励':'前往完成','wide'+(q.ready?' shine':''))+'</section>'+
    head('启程足迹','已完成 '+s.mission+' 项')+path+
    (unseen.length?head('沿途解锁','按通关顺序开放')+unseen.map(([k,[stage,label]])=>
      action('open:'+k,landmark(k)+'<div><b>'+label+'</b><small>通过 '+stageTag(stage)+' 开放</small></div><span>'+svg('lock',13)+' 差 '+(stage-s.stage)+' 关</span>','notice-line')
    ).join(''):head('航线已全开','继续挑战')+flex(btn('open:adventure','群岛航图','grow blue')+btn('open:pilot:1','航海日志','grow')))
}
function daily(s){
  const claims=s.today.claims,n=claims.length
  return '<header class="post-heading"><small>风铃邮局</small><h2>每日委托</h2><p>每天零点换新 · 北京时间</p></header>'+
    '<section class="chest-order">'+img('chest')+'<div><b>活跃宝箱　'+count(n,4)+'</b>'+bar(n,4)+loot({...dailyChest,...markPreview(s,'daily')})+'</div>'+
    btn('claim:chest',s.today.chest?'已领':'领取','sm',!chestReady(s))+'</section>'+
    head('今日来件','已领取 '+n+' / '+DAILIES.length)+
    DAILIES.map(([name,k,t,go,reward],i)=>{
      const done=claims.includes(i),ready=readyDaily(s,i),locked=!unlocked(s,go)
      return '<div class="notice-line'+(done?' filed':'')+'">'+landmark(go,k==='kills'?'m1':null)+
        '<div><b>'+name+'</b><small>'+count(s.today[k],t)+(locked?' · '+stageTag(FEATURES[go][0])+' 后开启':'')+'</small>'+loot(reward)+'</div>'+
        btn(ready?'claim:daily:'+i:'go:'+(locked?'story':go),done?'已领':ready?'领取':locked?'出征':'前往',ready?'sm':'sm blue',done)+'</div>'
    }).join('')
}
export const quests=(s,p)=>({title:'港口委托',wallet:false,tabs:['主线任务','每日委托'],html:p.tab?daily(s):storyline(s)})


const sites={taps:'gather',trained:'army',wins:'story',kills:'story',raids:'raid',trips:'travel',tower:'tower',rush:'rush',duels:'arena'}
function stampBook(s){
  const day=(s.loginDays-Number(s.today.login))%7
  return head('七日补给','累计签到 '+s.loginDays+' 天')+
    '<div class="week-stamps">'+LOGIN.map((items,i)=>{
      const done=i<day||i===day&&s.today.login,today=i===day&&!done
      return '<article class="day-seal'+(today?' today':done?' marked':'')+'"><b>第 '+(i+1)+' 天</b>'+loot(items)+
        (done?'<em>'+svg('check',14)+' 已签</em>':today?btn('claim:login','签到','sm shine'):'<small>待领取</small>')+'</article>'
    }).join('')+'</div>'+note('每签到七天完成一轮。漏签不重置，回来可从下一个印章继续。')
}
function fest(s,e){
  const site=sites[e.key],open=unlocked(s,site)
  return head('本期挑战','当前 '+s.event.score)+note(esc(e.detail))+
    '<div class="procession">'+milestones.map((v,i)=>{
      const taken=s.event.claims.includes(i),ready=s.event.score>=e.goal*v
      return '<div class="notice-line'+(taken?' filed':'')+'">'+img(['lantern0','lantern4','lantern8'][i])+
        '<div><b>'+targets[e.key]+' '+v*e.goal+' 次</b>'+bar(s.event.score,v*e.goal,count(s.event.score,v*e.goal))+loot(festivalPrize(s,e,i))+'</div>'+
        btn('festival:'+i,taken?'已领':'领取','sm',taken||!ready)+'</div>'
    }).join('')+'</div>'+note('集齐三档奖励，留下本期纪念章。已收集 '+s.badges.length+' 枚。')+
    flex(btn('go:'+(open?site:'story'),open?'前往'+(FEATURES[site]?.[1]||'采集'):'出征解锁','wide blue'),'actions')
}
export function event(s,p){
  const e=ensureEvent(s)
  const art='<header class="feast-heading"><small>风铃港 · 浮灯夜</small><h2>'+esc(e.name)+'</h2><p>'+dateString(e.start)+' 至 '+dateString(e.end-1)+'</p></header>'
  let html
  if(p.tab===0)html=stampBook(s)
  else if(p.tab===1)html=fest(s,e)
  else{
    const list=calendar.filter(c=>c.start>e.start)
    html=head('活动日历','内容规划 · 以上线为准')+(list.length?list.map(c=>
      '<article class="notice-line">'+landmark(sites[c.key],c.pic)+'<div><b>'+esc(c.name)+'</b><small>'+c.date+' · '+esc(c.detail)+'</small></div></article>'
    ).join(''):note('后续庆典尚未公布。新一轮周常远征会在本期结束后接续。'))
  }
  return {title:'浮岛庆典',wallet:false,tabs:['每日签到','限时活动','后续预告'],html:art+html}
}
