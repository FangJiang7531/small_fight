import { img,esc,svg,box,flex,row,head,pill,note,banner,fmt,stamp } from '../ui.js'
import { sbtn,act,empty,meters,rank,squadPreview,dateLabel } from './common.js'

const ownership=(island,guild)=>island.guildId===guild.id?'our':island.guildId?'rival':'free'
const tag=(island,guild)=>pill(({our:'本会占领',rival:'敌方据点',free:'中立驻军'})[ownership(island,guild)],({our:'good',rival:'red',free:'blue'})[ownership(island,guild)])
const short=(island,guild)=>({our:'己方',rival:'敌方',free:'中立'})[ownership(island,guild)]
const sectionTitle=['战场','战报','周榜']
const markerPositions=['west','mid','east']

function tacticalMap(war,guild,index){
  const path='<svg class="soc-skyway" aria-hidden="true" viewBox="0 0 340 178" preserveAspectRatio="none"><path fill="none" stroke="rgba(255,248,202,.95)" stroke-width="3.3" stroke-linecap="round" stroke-dasharray="1 7" d="M57 60 Q118 33 173 98 Q216 47 281 43" /></svg>'
  const bases=war.islands.map((base,i)=>{
    const picked=base.id===index
    return act('islandDetail:'+base.id,
      '<i>'+img(base.pic)+'</i><b>'+esc(base.name)+'</b><small>'+short(base,guild)+' · '+fmt(base.points)+' 分</small>',
      'soc-fort '+markerPositions[i]+' '+ownership(base,guild)+(picked?' selected':''),
      '查看'+base.name+'，'+short(base,guild)+'，'+base.points+' 分')
  }).join('')
  return '<div class="soc-map">'+img('sky','soc-map-scene')+path+bases+'</div>'
}
function warLog(st,w){
  return head('本会攻防','按作战时间倒序')+
    (w.reports.map(r=>{
      const place=w.islands.find(b=>b.id===r.islandId)
      return box(flex('<div class="grow"><b>'+esc(place?.name||'争夺战')+'</b>　'+
        pill(r.win?'进攻获胜':'守军获胜',r.win?'good':'blue')+note(dateLabel(r.at,st.now))+'</div>'+
        sbtn('replayIsland:'+Number(r.id),'回放','sm blue'))+
        '<div class="soc-duel"><span>'+esc(r.attackerGuild||'远征军')+'<small>'+esc(r.attacker)+'</small></span>'+
        img('swords')+'<span>'+esc(r.defenderGuild||'中立驻军')+'<small>'+esc(r.defender)+'</small></span></div>')
    }).join('')||empty('shield','战旗还未升起','进攻或抵御其他公会后，可在这里回放战况。'))
}

export function renderIslands(st,ui){
  const {guild:g,me}=st
  const w=g.war
  const i=Number(ui.warBoard)||0
  const held=w.islands.filter(b=>b.guildId===g.id)
  const points=held.reduce((sum,b)=>sum+b.points,0)
  const left=Math.max(0,w.limit-w.attacks)
  const changes=Math.max(0,w.dispatchLimit-w.dispatches)
  let html='<div class="soc-war-nav">'+sectionTitle.map((title,k)=>act('warBoard:'+k,title,'soc-war-option'+(k===i?' chosen':''))).join('')+'</div>'
  let foot=''
  if(i===1)return {html:html+warLog(st,w),foot:sbtn('warBoard:0','返回浮岛战场','wide blue')}
  if(i===2){
    html+=banner('journey','公会战周榜',stamp(st.weekEnd,true)+' 结算')+
        meters(['本会战分',fmt(w.score)],['本会排名',w.rank||'—'],['当前占领',held.length+' / '+w.islands.length])+
        note('每次夺岛获胜增加 10 战分。北京时间零点按占领情况结算，随后据点回归中立。周一另发排行奖励。')+
        head('公会排行')+(w.ranking.map(v=>box(flex(rank(v.rank)+'<div class="grow"><b>'+esc(v.name)+'</b> '+(v.id===g.id?pill('本会','good'):'')+'</div><strong>'+fmt(v.score)+' 分</strong>'))).join('')||note('本周尚无战分。'))
    foot=sbtn('warBoard:0','返回浮岛战场','wide blue')
    return {html,foot}
  }
  const selected=w.islands.find(b=>b.id===ui.island)||w.islands[0]
  if(!selected)return {html:html+empty('map','等待开战','暂时没有可以挑战的据点。'),foot:''}
  const ours=selected.guildId===g.id
  const canDispatch=selected.canDispatch??(ours&&(selected.npc||!selected.defenderId||selected.defenderId===me.id||['leader','officer'].includes(me.role)))
  html+=tacticalMap(w,g,selected.id)+
    meters(['公会战分',fmt(w.score)],['今夜占领收益','+'+fmt(points)],['今日进攻',left+'/'+w.limit])+
    box(flex('<div class="grow"><b>'+esc(selected.name)+'</b> '+tag(selected,g)+'</div><strong>+'+fmt(selected.points)+' 分</strong>','spread')+
      note('所属 · '+esc(selected.guildName||'中立')+'　守军 · '+esc(selected.defender?.name||'驻守队'))+
      (selected.defender?squadPreview(selected.defender):'')+
      (ours?note(!changes?'今日换防次数已用完。':!canDispatch?'会长、副会长或当前驻守人可更换防守队伍。':'使用现有阵容替换驻守队伍。','blue'):note('攻克后自动驻守，全会可出战支援。','blue')))+
    head('争夺规则',stamp(w.end,true)+' 结算')+note('每天可进攻 '+w.limit+' 次、换防 '+w.dispatchLimit+' 次。服务器按统一军阶自动对战，每次胜利为公会增加 10 战分。')+
    note('每天零点按照实际占领的据点结算战分、周积分及参与奖励，随后中立守军回归。可在战报中重温战斗。')
  foot=flex(sbtn('go:army:2','调整阵型','blue')+(ours?
      sbtn('dispatchIsland:'+selected.id,'换防 '+changes+'/'+w.dispatchLimit,'grow',!changes||!canDispatch):
      sbtn('attackIsland:'+selected.id,svg('play',14)+' 进攻 '+left+'/'+w.limit,'grow',!left)))
  return {html,foot}
}
