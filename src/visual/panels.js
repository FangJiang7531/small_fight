import {prefersQuiet} from '../quiet.js'
import {sealReport} from '../war-art.js'
import {bondText} from '../dragon-bond.js'
import {rankGlyph} from '../rank-art.js'
import {HEROES,HERO_QUALITY,TROOPS,DRAGONS,FOES,BLESS} from '../content.js'
import {WEATHER} from '../battle.js'
import {MODE_NAMES} from '../modes.js'
import {stageInfo} from '../world.js'
import {GATES} from '../rifts.js'
import {svg,esc,img,fmt,percent,rewards,inspectAttrs} from '../ui.js'

const button=(id,label,style='',aria='')=>'<button type="button" class="'+style+'" data-battle="'+id+'"'+(aria?' aria-label="'+esc(aria)+'"':'')+'>'+label+'</button>'
export const control=(key,label,style='')=>button(key,label,'btn '+style)
export const skill=u=>u.type==='d'?u.bond?.art||DRAGONS[u.id]:HEROES[u.id]
const lineSymbol=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>'
const shield=lineSymbol('M12 2 3.8 5v5.5C3.8 16.6 9 20.2 12 22c3-1.8 8.2-5.4 8.2-11.5V5zM12 7v9M8.8 10h6.4')
const crossed=lineSymbol('M2.5 3l4 .8L18 16l-2.1 2.1L3.3 6.8zM14.2 19.8l5.5-5.5M17.3 17.3l4 4M15 8l2.9-4.2 3.6-.8-.8 3.8-4.1 4M14 10l-3.6 3.8M8.8 16 6.7 18.1M9.8 19.8l-5.5-5.5M6.7 17.3l-4 4')
const wind=['M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.6 1.6M17.4 17.4 19 19M5 19l1.6-1.6M17.4 6.6 19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0','M3 8h10a2.5 2.5 0 1 0-2.5-2.5M2 12h17a2.5 2.5 0 1 0-2.5-2.5M5 16h9a2.5 2.5 0 1 1-2.5 2.5','M13 2c1 7-6 8-5 12-2-1-2-3-2-5-7 14 15 18 14 4-.3-3-2-4-3-5v4c-2-2 0-6-4-10Z','M4 5h16l2 6-10 10L2 11zM2 11h20M8 11l4-6 4 6-4 10z','M4 5l7 7-7 7m9-14 7 7-7 7'].map(lineSymbol)
const trophy='<svg aria-hidden="true" class="bv-flourish" viewBox="0 0 300 62" fill="none"><g stroke="currentColor" stroke-width="1.35" stroke-linecap="round"><path d="M12 32h68l22 10h18m-68-19h29l20 10h10M77 14l20 10h12M288 32h-68l-22 10h-18m68-19h-29l-20 10h-10m34-19-20 10h-12"/><path d="M99 8l3 5 5 3-5 3-3 5-3-5-5-3 5-3ZM201 8l3 5 5 3-5 3-3 5-3-5-5-3 5-3Z" fill="currentColor"/></g></svg>'
export function titleFor(b){
  if(b.portal)return GATES[b.portal.id].name+' · 裂隙'
  if(b.mode==='story'){const st=stageInfo(b.n);return st.tag+'　'+st.name}
  if(b.mode==='tower')return '无尽之塔 · '+b.n+' 层'
  if(b.mode==='arena')return b.source==='online'?'同服切磋':b.source==='share'?'好友切磋':'训练演习'
  return MODE_NAMES[b.mode]||'战斗'
}
const skillCard=(u,i)=>{
  const s=skill(u),grade=u.type==='d'?[5,2,1][u.id]:HERO_QUALITY[u.id]
  return button('skill:'+i,
    '<span class="bv-frame rarity-'+grade+'">'+img((u.type==='d'?'drake':'tale')+u.id,'bv-face')+rankGlyph(grade)+'<span class="bv-spent"></span><strong class="bv-count"></strong>'+img(s.icon,'bv-icon')+
    '<i class="bv-hp"><i></i></i></span><span class="bv-skillname">'+s.skill+'</span>','bv-skill bv-'+u.type,u.name+' · '+s.skill)
}
const track=(pic,text,css)=>'<div class="bv-gauge '+css+'">'+img(pic)+'<b>'+esc(text)+'</b><div><i></i><span></span></div></div>'
export function frame({battle:b,state:s,replay},skills){
  const teams=b.pvp?track(b.fronts[0][0].pic,s.name,'bv-ally')+track(b.fronts[1][0].pic,b.rival||'对手','bv-foe'):
    b.mode==='raid'?track('m'+b.spec.leader,FOES[b.spec.leader].name,'bv-foe'):b.mode==='rush'?track('chest','矿车','bv-ally'):''
  const phases=b.pvp?'<span class="bv-versus">'+(replay?'战斗回放':'自动对决')+'</span>':
    '<span class="bv-wave"></span><div class="bv-beads">'+b.spec.total.map(()=>'<i></i>').join('')+'</div>'
  const heading='<header class="bv-head">'+button('pause',svg('pause',22),'bv-square bv-pause','暂停战斗')+
    '<div class="bv-title"><div><i></i><b>'+esc(titleFor(b))+'</b><i></i></div><div class="bv-sub">'+phases+'<small>'+svg('time',13)+'<span class="bv-timer"></span></small></div></div>'+
    button('speed','<b>'+s.settings.speed+'×</b><small>倍速</small>','bv-square bv-speed','战斗倍速')+'</header>'
  const meter=teams?'<div class="bv-gauges">'+teams+'</div>':
    '<div class="bv-badges"><span>'+shield+'<b class="bv-size"></b></span><span class="bv-weather">'+wind[b.weather]+WEATHER[b.weather][0]+'</span><span>'+crossed+'<b class="bv-kills"></b></span></div>'
  const normalDeck=button('auto',svg('refresh',20)+'<span></span>','bv-auto','自动施放技能')+
    '<div class="bv-skills">'+skills.map(skillCard).join('')+'</div>'+
    button('ultimate','<span class="bv-core">'+img('thunder')+'<b></b></span><span class="bv-skillname">天罚雷霆</span>','bv-ultimate','天罚雷霆')
  const autoUnits=(list,side)=>'<div class="bv-team">'+list.map((u,i)=>'<div class="bv-token" data-index="'+side+'-'+i+'">'+img(u.pic)+'<i class="bv-hp"><i></i></i></div>').join('')+'</div>'
  const arenaDeck=b.pvp?autoUnits(skills,0)+'<b>VS</b>'+autoUnits(b.fronts[1].filter(u=>u.type==='h'||u.type==='d'),1):
    replay?autoUnits(skills,0)+'<b>VS</b><div class="bv-team"><div class="bv-token">'+img('m'+b.spec.leader)+'</div></div>':''
  return '<div class="bv-stage '+(b.pvp?'is-arena':'')+'">'+img(b.field,'bv-land')+
    '<canvas class="bv-canvas" aria-label="'+(replay?'战斗回放':b.pvp?'双方自动交战':'点击敌人集火')+'"></canvas>'+
    '<div class="bv-top">'+heading+meter+'</div>'+
    '<div class="bv-cutin" aria-hidden="true"></div><div class="bv-combo"><b></b><span>连斩</span></div><div class="bv-casts"></div><div class="bv-waveflag"></div>'+
    '<footer class="bv-deck"><div class="bv-hint" aria-live="polite"></div>'+
    (b.pvp||replay?'<div class="bv-lineup">'+arenaDeck+'</div>':'<div class="bv-streak"><i></i></div><div class="bv-hand">'+normalDeck+'</div>')+
    '</footer><div class="bv-overlay" hidden></div></div>'
}

export function pausePanel(b,skills,replay){
  const [forecast,effect]=WEATHER[b.weather]
  return '<section class="bv-popup" role="dialog" aria-label="战斗暂停"><h2>战斗暂停</h2><div class="bv-scroll">'+
    '<h3>'+esc(titleFor(b))+'</h3><p>'+esc(replay?'正在观看战斗回放，倍速只影响观看进度。':b.pvp?'竞技双方自动施法，倍速只影响观看进度。':forecast+' · '+effect)+'</p>'+
    (!b.pvp&&!replay?'<p>点敌人集火，追加伤害并积攒怒气。怒气满后可施放天罚雷霆。</p>':'')+
    '<h3>出战技能</h3>'+skills.map(u=>{
      const a=skill(u)
      return '<div class="bv-roster">'+img(a.icon)+'<div><b>'+a.skill+' · '+u.skillMax.toFixed(1)+' 秒</b><p>'+a.desc+'</p></div></div>'
    }).join('')+
    (b.bless.length?'<h3>当前祝福</h3><p>'+b.bless.map(k=>BLESS[k][0]).join('、')+'</p>':'')+
    '</div><div class="bv-actions">'+control('askExit',replay?'离开回放':b.pvp?'离开':'撤退','dark')+control('resume',svg('play',16)+(replay?'继续观看':'继续战斗'),'green')+'</div></section>'
}
export function exitPanel(ctx){
  const {battle:b,replay}=ctx
  return '<section class="bv-popup bv-exit" role="dialog" aria-label="撤退确认"><h2>'+(replay?'离开回放':b.pvp?'离开对战':'确认撤退')+'</h2><div class="bv-scroll">'+
    img('shield')+'<p>'+(replay?'立即结束观看，返回原页面。':b.pvp&&b.source==='online'?'离开会放弃本次本机结算，已登记的同服战绩仍会保留。':'撤退后不会获得本场奖励。所有出战单位将安全归队。')+'</p></div>'+
    '<div class="bv-actions">'+control('resume',replay?'继续观看':'继续战斗','green')+control('exit',b.pvp||replay?'确认离开':'确认撤退','red')+'</div></section>'
}
export function blessPanel(b){
  return '<section class="bv-popup bv-bless" role="dialog" aria-label="选择祝福"><h2>高塔祝福</h2><div class="bv-scroll"><p>第 '+b.wave+' 波已清除，选择一项强化，本层持续生效。</p>'+
    b.choices.map(i=>{
      const [name,pic,desc]=BLESS[i]
      return button('choose:'+i,img(pic)+'<div><b>'+name+'</b><p>'+desc+'</p></div>'+svg('right',18),'bv-option',name)
    }).join('')+'</div><div class="bv-actions">'+control('askExit','离开高塔','dark')+'</div></section>'
}
const sources=new Map([...HEROES,...TROOPS,...DRAGONS].map(u=>[u.pic,u.name]))
const metric=(value,label)=>'<span><b>'+value+'</b><small>'+label+'</small></span>'
export function resultPanel(ctx,r,automatic=false){
  const {battle:b,replay=false}=ctx
  const lost=!r.win,raid=b.mode==='raid',finish=raid&&lost
  const headline=finish?'讨伐结束':lost?'再整旗鼓':b.pvp?'对决胜利':b.mode==='tower'?'登塔成功':b.mode==='rush'?'护送成功':'战斗胜利'
  const emblem=lost?(finish?'m15':'shield'):'cup'
  const motes=prefersQuiet(ctx.state)?'':'<span class="bv-fall" aria-hidden="true">'+
    Array.from({length:12},(_,i)=>'<i style="left:'+(i*37+5)%100+'%;animation-delay:-'+(i*.33)+'s"></i>').join('')+'</span>'
  const rank=Object.entries(b.counter).filter(([,x])=>x>0).sort((a,b)=>b[1]-a[1])
  const sourceName=pic=>esc(pic===b.seal?.pic?b.seal.name:sources.get(pic)||'其他')
  const champion=rank.length&&b.damage>0?
    '<span class="bv-champion">'+img(rank[0][0])+'<span>输出最高　<b>'+sourceName(rank[0][0])+'</b></span><strong>'+percent(rank[0][1],b.damage)+'</strong></span>':''
  const tip=()=>b.pvp?'调整上阵英雄和阵型，再发起挑战。':
    b.portal?'每波点亮星核获得增益，可更换契约或调整星图。':
    b.mode==='rush'?'优先集火冲向矿车的敌人，安排射手保护后排。':
    b.clock>=b.limit?'尝试换用锋矢阵或提升武器等级，增加输出。':
    ctx.state.team.length===1?'去英雄名册招募希露，为前排补充远程火力。':'尝试强化英雄和盾卫，或加入治疗英雄。'
  const lootCount=Object.values(r.items||{}).filter(n=>n>0).length
  const extra=r.extra||''
  const forge=r.forged
  const smith=forge?'<div'+inspectAttrs(forge.recycle?'ore':'armor:'+forge.i)+' class="bv-forged rarity-'+forge.rank+'">'+img(forge.pic)+'<b>'+(forge.recycle?'装备回收':forge.promote?'武装升阶':'星铸')+'</b> '+forge.title+(forge.target?'　Lv.'+forge.target:'')+'</div>':''
  const content=(r.level>r.old?'<div class="bv-level">领主升级　Lv.'+r.old+' → Lv.'+r.level+'</div>':'')+
    (extra?'<p class="bv-special">'+esc(extra)+'</p>':'')+
    (r.unlocks?.length?'<p class="bv-unlock">已解锁　'+r.unlocks.map(esc).join(' · ')+'</p>':'')+
    (lootCount?rewards(r.items):'')+smith+
    (r.bond?'<p class="bv-unlock">'+bondText(r.bond)+'</p>':'')+
    (r.xp||r.glory?'<div class="bv-gains">'+(r.xp?'<span>领主经验 +'+r.xp+'</span>':'')+(r.glory?'<span>战令 +'+r.glory+'</span>':'')+'</div>':'')+
    (replay?'<p>回放结束，不会重复发放奖励。</p>':lost&&!finish?'<p>'+tip()+'</p>':'')
  const details='<div class="bv-data">'+
    '<div><b>总伤害 '+fmt(b.damage)+'</b><b>总治疗 '+fmt(b.healed)+'</b></div>'+
    (b.seal?.casts?'<p class="bv-seal-note">'+esc(sealReport(b.seal))+'</p>':'')+
    rank.map(([pic,v],i)=>'<div class="bv-source'+(i===0?' bv-leader':'')+'" style="--index:'+i+'">'+img(pic)+'<span><b>'+sourceName(pic)+'</b><i><i style="width:'+percent(v,rank[0][1])+'"></i></i></span><span><b>'+fmt(v)+'</b><small>'+percent(v,b.damage)+'</small></span></div>').join('')+
    (!rank.length?'<p>本场未造成伤害。</p>':'')+'</div>'
  const canNext=r.first&&r.win&&b.mode==='story'&&!replay
  const retry=!replay&&(!b.pvp||b.source==='practice')&&!canNext&&!(b.mode==='travel'&&r.win)&&!(b.mode==='tower'&&r.win)
  const foot=control('back',replay?'结束回放':b.mode==='travel'?'返回航路':b.pvp?'返回竞技场':'返回','dark')+
    (canNext?control('next',img('swords')+'下一关','shine'):retry?control('retry',svg('refresh',17)+'再次挑战','blue'):
      replay||b.pvp?'':control('home','返回王城','blue'))
  return '<section class="bv-result '+(raid?'is-raid':lost?'is-defeat':'is-victory')+(b.mode==='travel'?' by-sea':'')+'" role="dialog" aria-label="'+headline+'">'+
    '<div class="bv-crest"><i></i>'+motes+'<div>'+trophy+img(emblem)+'</div><h2>'+headline+'</h2></div>'+
    '<div class="bv-results-box"><div class="bv-stage-label">'+esc(titleFor(b))+(b.pvp?' · '+esc(b.rival):'')+'</div>'+
    '<div class="bv-metrics">'+metric(raid?fmt(b.bossDamage):b.kills,raid?'首领伤害':'击败')+metric((Math.round(b.clock*10)/10)+' 秒','用时')+metric(b.maxStreak,'最高连斩')+'</div>'+
    '<div class="bv-tabs">'+button('results',img(replay?'guidebook':'chest')+(replay?'比赛概况':'战斗结算'),'is-on')+button('report',img('swords')+'伤害分析')+'</div>'+
    '<div class="bv-scroll"><div class="bv-earn'+(lootCount>=6?' more-loot cols-'+(lootCount===6?3:lootCount<9?4:5):lootCount===5?' has-five':'')+'">'+content+champion+'</div><div class="bv-report" hidden>'+details+'</div></div>'+
    (automatic?'<div class="bv-autoline"><span><b>4</b> 秒后出征 · 剩余 '+ctx.chainLeft+' 场</span>'+button('cancel','取消连战')+'</div>':'')+
    '<div class="bv-actions">'+foot+'</div></div></section>'
}
