import {btn,action,svg,head,flex,detailImg,fmt,img,loot} from '../ui.js'
import {FOES} from '../content.js'
import {enemyConfig} from '../battle.js'
import {markPreview} from '../chronicle.js'
import {MODE_NAMES,trialReward} from '../modes.js'
import {sum} from '../world.js'
const tips={
  tower:['高塔守卫','第 1、3 波过后可从三种祝福中选一项。效果只在本场生效。'],
  raid:['深渊龙王','躲开龙息红圈，集中火力。每削减一段生命，结算评级随之提高。'],
  rush:['琥珀礁矿区','车厢有自己的耐久。先消灭逼近后排的敌人，保护矿车到最后一波。']
}
function forecast(key,cfg){
  if(key==='raid')return '<div class="wyrm-gauge"><div>'+Array.from({length:10},()=>'<i></i>').join('')+'</div><small>伤害评级　1 到 10 星</small></div>'
  const tower=key==='tower'
  return '<div class="wave-road">'+cfg.total.map((n,i)=>{
    const last=i===cfg.waves-1,boon=tower&&[0,2].includes(i)
    return '<div class="'+(boon?'blessed':last?'target':'')+'"><span>'+(i+1)+'</span><small>'+(boon?'祝福':last&&cfg.boss?'首领':n+' 只')+'</small></div>'
  }).join('')+'</div>'
}
export function challenge(s,key,team){
  const tower=key==='tower',raid=key==='raid',n=tower?s.tower+1:Math.max(1,s.stage),cfg=enemyConfig(key,n)
  const count=3-Math.min(3,raid?s.today.raids:s.today.rush)
  const best=tower?'第 '+n+' 层':raid?'最高伤害 '+fmt(s.bestBoss):'最高击败 '+fmt(s.bestRush)
  const gain=trialReward(key,n,raid?10:1)
  if(tower)Object.assign(gain,markPreview({tower:n},'tower'))
  const foeId=cfg.boss?cfg.leader:cfg.foes[0],foe=FOES[foeId]
  const [title,tip]=tips[key]
  const particles=Array.from({length:9},(_,i)=>'<i style="left:'+(8+i*31%86)+'%;bottom:'+(3+i*27%62)+'%;--i:'+i+'"></i>').join('')
  const intro='<div class="expedition-art" data-climate="'+key+'">'+particles+'<small>'+best+'</small><h2>'+title+'</h2>'+
    '<div>'+svg('time',15)+cfg.time+' 秒　'+cfg.waves+' 波 · '+sum(cfg.total)+' 名敌军</div></div>'
  const hint=s.harbor.hints&&!s.harbor.noted.includes(key)
  const intel='<section class="battle-route">'+forecast(key,cfg)+'<div>'+detailImg(foe.pic,'','foe:'+foeId)+
    '<div><b>'+(cfg.boss?'首领':'先锋')+' · '+foe.name+'</b><p>'+tip+'</p></div>'+
    (hint?action('coach:noted','明白','brief-read'):'')+'</div></section>'
  const pay=tower?'本层首胜':raid?'最高档奖励':'每击破一名敌军'
  const guide=tower?'每 3 层有风印，每 30 层另获天穹敕印。':raid?'按实际伤害结算，每日可领三场。':'护送成功另得 2 风羽，每日可领三场。'
  return {title:MODE_NAMES[key],wallet:false,
    html:intro+intel+head(pay,tower?(n%5?'每 5 层额外星珀':'星珀提升'):'今日剩余 '+count+' / 3')+
      '<section class="expedition-art-net">'+loot(gain)+'<small>'+guide+'</small></section>'+
      head('出战阵容',action('open:army:2','变更阵型 '+svg('right',14),'expedition-art-edit'))+team,
    foot:flex(btn('open:heroes','英雄名册','blue')+btn('fight:'+key,!tower&&!count?'练习 · 无奖励':'开始挑战','big grow'))}
}
