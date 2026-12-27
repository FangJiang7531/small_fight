import * as R from './rifts.js'
import {WEATHER} from './battle.js'
import {img,svg,action,head,note,btn,bar,flex,loot,pill,box,fmt} from './ui.js'
import {stageTag,award} from './world.js'
const tabs=['征战','星图','周常']
function riftMap(s,p){
  const r=s.rift,id=R.GATES[p.i]&&s.stage>=R.GATES[p.i].gate?p.i:0
  const g=R.GATES[id],entry=R.portal(s,id),[weather,desc]=WEATHER[entry.weather]
  const max=2+R.pactValue(entry.mask)
  const cards=R.GATES.map((area,i)=>{
    const closed=s.stage<area.gate
    return action('riftSelect:'+i,img(area.cover)+'<span>'+area.name+'</span><small>'+(closed?svg('lock',12)+stageTag(area.gate):'本周 '+r.best[i]+' 星')+'</small>',
      'portal-tile'+(i===id?' active':'')+(closed?' locked':''),area.name,closed)
  }).join('')
  const html='<div class="portal-row">'+cards+'</div>'+
    '<section class="rift-land">'+img(g.cover,'rift-sky')+img('m'+g.leader,'rift-boss')+'<div><small>四波守军 · '+weather+'</small><b>'+g.name+'</b><p>生涯最佳 '+r.record[id]+' 星</p></div></section>'+
    box(flex(img(g.gem,'row-pic')+'<div class="grow"><b>点亮星核 · '+g.effect+'</b>'+note('每波点击光圈。'+g.detail+'若守军尚在，超时会让'+g.loss+'。')+'</div>')+note('本周天气 · '+desc))+
    head('自选契约','胜利 1 星 · 点亮两枚再加 1 星')+
    '<div class="pact-list">'+R.PACTS.map(([name,detail,gate,value,pic],i)=>{
      const off=s.stage<gate,on=entry.mask&(1<<i)
      return action('pact:'+id+':'+i,img(pic)+'<div><b>'+name+'　+'+value+' 星</b><small>'+(off?stageTag(gate)+' 开放':detail)+'</small></div>'+
        '<i>'+(off?svg('lock',12):on?svg('check',14):'')+'</i>','pact-entry'+(on?' active':''),name,off)
    }).join('')+'</div>'+
    note('可反复挑战。只记录每座门的最高星数，生涯每提高一星立即发放以下物资。')+
    loot({gem:45,book:6,elixir:4,star:10})+
    flex(btn('open:army:2','调整阵型','sm blue')+btn('open:dragon','更换巨龙','sm blue'),'actions')
  return {html,foot:flex(btn('tab:2','本周 '+R.weeklyScore(s)+' 星','blue')+btn('gateFight:'+id,img('swords')+' 挑战 · 最高 '+max+' 星','grow'))}
}
function starMap(s){
  const r=s.rift,locked=s.stage<60
  const left=R.pointsLeft(s)
  let html='<section class="chart-top">'+img('vault')+'<div><b>群星回廊</b><p>'+(locked?'通关 3-20 开放':'可用星点 '+left+' / '+R.totalPoints(s))+'</p></div></section>'+
    note('三个星门的生涯最佳星数合计为星点。第三章开始，每完成一个大章再加 1 点，共可投入 60 点。可随时免费调整，只作用于个人远征。')
  html+=R.CONSTELLATIONS.map(([name,stat,pic,step,t1,t2],i)=>{
    const v=r.stars[i]
    const stars=Array.from({length:20},(_,j)=>'<i class="'+(j<v?'on ':'')+([4,11].includes(j)?'node':'')+'"></i>').join('')
    return box(flex(img(pic,'row-pic')+'<div class="grow"><b>'+name+'　'+v+' / 20</b>'+note(stat+' +'+(v*step*100).toFixed(1)+'%　每点 +'+(step*100).toFixed(1)+'%')+'</div>'+
      btn('stars:'+i+':-1','−','sm dark',locked||!v)+btn('stars:'+i+':1','＋','sm blue',locked||v>=20||!left))+
      '<div class="sky-line">'+stars+'</div>'+[t1,t2].map((t,j)=>flex(pill([5,12][j]+' 点',v>=[5,12][j]?'good':'')+'<span>'+t+'</span>','talent-note')).join(''))
  }).join('')
  return {html,foot:flex(btn('starReset','返还星点','dark grow',locked||!r.stars.some(Boolean))+btn(locked?'open:story':'tab:0',locked?'前往主线':'返回星门','grow'))}
}
function weekly(s){
  const r=s.rift,score=R.weeklyScore(s)
  const remaining=7-(s.today.day+3)%7
  const challenge=8,ok=r.record.every(v=>v>=challenge)
  const html=head('星门周常','周一 00:00 更新')+
    box(flex('<b>三门合计 '+score+' 星</b>'+pill(remaining===1?'明日刷新':remaining+' 天内刷新','blue'),'spread')+
      note('北京时间周一更新天气和当周最高星数，未领取的本周奖励到期失效。生涯纪录、星图及契约选择一直保留。')+
      R.GATES.map((g,i)=>flex('<span>'+g.name+'</span><small class="grow">本周 '+r.best[i]+' 星</small><b>生涯 '+r.record[i]+' 星</b>','weekly-row')).join(''))+
    R.WEEKLY.map(([need,items],i)=>{
      const done=r.claims&(1<<i)
      return box(flex('<b>本周累计 '+need+' 星</b>'+btn('weekly:'+i,done?'已收取':'收取','sm',!!done||score<need),'spread')+loot(items))
    }).join('')+
    head('生涯壮举','仅一次')+
    box(flex(img('edict','row-pic')+'<div class="grow"><b>三门执星者</b>'+note('三座星门生涯纪录分别达到 8 星，获得一枚天穹敕印。')+'</div>'+btn('riftCrown',r.crowned?'已收取':'收取','sm',r.crowned||!ok))+
      bar(r.record.filter(v=>v>=challenge).length,3,r.record.filter(v=>v>=challenge).length+' / 3','blue'))+
    note('累计胜利 '+fmt(r.wins)+' 次 · 点亮星核 '+fmt(r.hits)+' 枚。')
  return {html,foot:btn('tab:0','返回星门','wide')}
}
export function riftPanel(s,p){
  R.syncRift(s)
  return {title:'星门裂隙',wallet:false,tabs,...[riftMap,starMap,weekly][p.tab](s,p)}
}
export function handleRift({s,p,commit,refresh,changeStat,showLoot,launch,ask},a,i,d){
  if(s.stage<45||p?.key!=='rift')return
  if(a==='riftSelect'&&R.portal(s,i)){p.i=i;refresh()}
  if(a==='pact'&&R.togglePact(s,i,d))commit()
  if(a==='gateFight'&&R.portal(s,i))launch('rift',{id:i})
  if(a==='stars')changeStat(()=>R.shiftStars(s,i,d),'星图已更新')
  if(a==='starReset')ask('返还星点',note('全部星点都将变为可用状态，可立刻重新分配。'),'全部返还',()=>changeStat(()=>s.rift.stars.fill(0),'星点已全部返还'))
  if(a==='weekly'){
    const items=R.weeklyClaim(s,i)
    if(items){award(s,items);commit();showLoot('星门周常',items)}
  }
  if(a==='riftCrown'&&R.crownRift(s)){commit();showLoot('三门执星者',{edict:1})}
}
