import {openRun,sameCourse} from '../race/replay.js'
import {gradeOf,stamp} from '../race/course.js'
import {medalNames} from '../race/panel.js'
import {RELAY,parts} from '../race/relay.js'
import {DRAGONS} from '../content.js'
import {img,esc,head,box,flex,svg,note,pill,portrait,stamp as date} from '../ui.js'
import {sbtn,act,rank,gate,networkBar,empty,meters,mailButton} from './common.js'

const banner=(k,title,desc)=>'<section class="derby-paint">'+img(k)+'<div><b>'+esc(title)+'</b><span>'+esc(desc)+'</span></div></section>'
const flight=()=>sbtn('go:race:3','去周赛','grow')
const splits=(legs,prior=null)=>'<div class="relay-legs">'+legs.map((t,k)=>'<div><small>'+RELAY[k]+'</small><strong>'+stamp(t)+'</strong>'+
  (prior&&t<prior[k]?'<em>快 '+((prior[k]-t)/60).toFixed(2)+' 秒</em>':'')+'</div>').join('')+'</div>'
// 展示服务器算出的名次，包含榜外自己的 rows 不能再按数组位置重排。
function podium(rows){
  const front=rows.filter(x=>x.rank>=1&&x.rank<=3)
  if(!front.length)return ''
  const seats=front.map(r=>act('windSpot:'+r.id,img('u'+(6+r.pilot))+
    '<span>'+rank(r.rank)+'<b>'+esc(r.name)+'</b><small>'+stamp(r.tick)+'</small></span>',
    'sf-stand place-'+r.rank,'查看第 '+r.rank+' 名 '+r.name+' 的分段成绩')).join('')
  return '<div class="sf-podium">'+img('airhall','sf-sky')+seats+'</div>'
}
function splitRace(row,mine){
  if(!mine||row.id===mine.id)return note('三段个人最快 · 可能来自不同场次')+splits(row.legs)
  return '<div class="sf-splits">'+note('分段最佳对照 · 可能来自不同场次')+
    row.legs.map((tick,i)=>{
      const own=mine.legs[i],gap=own-tick,widest=Math.max(1,tick,own)
      const lane=(label,t)=>'<div><span>'+label+'</span><u><i style="width:'+(t/widest*100)+'%"></i></u><b>'+stamp(t)+'</b></div>'
      return '<section><header><b>'+RELAY[i]+'</b><small class="'+(gap<=0?'ahead':'behind')+'">'+
        (!gap?'持平':'我'+(gap>0?'慢':'快')+' '+(Math.abs(gap)/60).toFixed(2)+' 秒')+'</small></header>'+
        lane('本人',own)+lane('对手',tick)+'</section>'
    }).join('')+'</div>'
}
const member=(v,me)=>'<div class="derby-name">'+rank(v.rank)+portrait(v.avatar)+'<div class="grow"><b>'+esc(v.name)+'</b> '+(v.id===me.id?pill('我','good'):'')+
  '<small>'+esc(v.guild||'无公会')+' · '+DRAGONS[v.pilot].name+'</small></div><strong>'+stamp(v.tick)+'</strong>'+img('port'+(5+v.medal))+'</div>'
function individual(row,me,expanded,old=false,mine=null){
  return box(member(row,me)+(old?'':flex('<span>穿环 '+row.passed+' · 精准 '+row.perfect+'</span>'+
    sbtn('windInfo:'+row.id,expanded?'收起':'分段','sm dark')+sbtn('windWatch:'+row.id,svg('play',12)+' 回放','sm blue')+
    sbtn('windChase:'+row.id,'对飞','sm'),'derby-tools')+
    (expanded?splitRace(row,mine):'')),'derby-row sf-runner-'+row.id)
}
function team(t,me){
  return box(flex(rank(t.rank)+'<div class="grow"><b>'+esc(t.name)+'</b> '+(me.guildId===t.id?pill('本会','good'):'')+note(t.count+' 位飞手')+'</div><strong>'+stamp(t.tick)+'</strong>','derby-main')+
    '<div class="relay-legs">'+t.legs.map((u,k)=>'<div>'+portrait(u.avatar)+'<small>'+esc(u.name)+'</small><b>'+['首棒','二棒','末棒'][k]+'</b><strong>'+stamp(u.tick)+'</strong></div>').join('')+'</div>','derby-row')
}
function card(s,data,me){
  const mine=data.rows.find(v=>v.id===me.id)
  const a=s.race.records[3],b=s.race.latest
  const local=a?openRun(a):null
  const current=local&&sameCourse(local,{id:3,week:data.week})
  if(!local)return empty('flyer1','还没有本周成绩','先到每周追风赛完成一圈，获得铜章即可上榜。')
  if(!current)return note('本机和服务器周次不同，请先核对设备日期。','bad')
  const sheet=(f,name,idx)=>{
    const grade=gradeOf(f)
    if(!grade)return note(name+'还未获得铜章，再试一次。')
    return box(flex(img('port'+(5+grade),'row-pic')+'<div class="grow"><b>'+name+'　'+stamp(f.tick)+'</b>'+note(medalNames[grade]+' · 精准 '+f.perfect+' · 穿环 '+f.passed)+'</div>'+
      sbtn('windPost:'+idx,'提交','sm'))+splits(parts(f),mine?.legs),'derby-local')
  }
  return sheet(local,'本地最佳',0)+(b&&b!==a?sheet(openRun(b),'刚刚完赛',1):'')
}
export function windPage(s,p,link,ui){
  const base=banner('aircup','追风联赛','22 环 · 个人与公会周赛')
  if(!link.online)return {html:base+gate(link,s,'regatta'),foot:flight()}
  const {regatta:d,me,guild,weekEnd}=link.state
  if(!d)return {html:base+networkBar(link)+empty('map','联机版还未更新','请让房主运行含追风联赛的新版本。现有赛道和好友飞行码仍可使用。'),foot:flight()}
  const mine=d.rows.find(r=>r.id===me.id),teamRow=d.teams.find(r=>r.id===me.guildId)
  const counter=meters(['个人排名',mine?mine.rank:'未登记'],['本周飞手',d.count],['接力排名',teamRow?teamRow.rank:'未组队'])
  let html=networkBar(link),foot=flex(mailButton(link)+flight())
  if(p.tab===1){
    html+=banner('airteam','三棒接力','每棒一人 · 全会共同提速')+
      (guild?meters(['本会飞手',d.members.length],['我的接力',d.members.includes(me.id)?'已加入':'未参加'],['接力排名',teamRow?teamRow.rank:'组队中']):
        empty('pass','找一群伙伴','加入公会后再提交一次个人纪录，即可参加接力。',sbtn('go:guild','寻找公会','sm blue')))+
      note('首棒飞到第 7 环，二棒飞到第 15 环，末棒冲线。全程由每位成员各自完成，取三位不同飞手的最快组合。')+
      (guild&&mine?.pledged&&mine.pledged!==me.guildId?note('本周已为其他公会出赛，下周可以为新公会接力。','bad'):'')+
      (guild?head(esc(guild.name),'全会已参赛 '+d.members.length+' 人')+
        (teamRow?team(teamRow,me):box(note('还需 '+Math.max(0,3-d.members.length)+' 位同会成员提交铜章或更好成绩。')+
         '<div class="relay-join">'+guild.members.filter(u=>d.members.includes(u.id)).map(u=>'<span>'+portrait(u.avatar)+esc(u.name)+'</span>').join('')+'</div>')):'')+
      head('本周接力榜','三段合计用时')+(d.teams.map(t=>team(t,me)).join('')||note('暂无完成三棒接力的公会。','center'))+
      note('每周一零点结算。完成组队的公会中，仍在本会的参赛成员都有接力补给。')
    foot=flex((guild?sbtn('go:chat:1','公会频道','blue'):mailButton(link))+sbtn('go:regatta:0','提交成绩','grow'))
  }else if(p.tab===2){
    const last=d.last
    html+=banner('airhall','荣誉长廊',last?'上周 · '+last.count+' 人完赛':'上周回顾')+
      (last?head('个人前十')+last.rows.map(r=>individual(r,me,false,true)).join('')+
        head('公会接力前十')+(last.teams.map(t=>team(t,me)).join('')||note('上周没有成队的公会。')):
        empty('port8','等待首份周报','周一北京时间零点后，来这里看上一周的名字和成绩。'))
  }else{
    html+=base+counter+head('我的飞行',date(weekEnd,true)+' 结算')+card(s,d,me)+
      note('提交后，其他飞手可回看、挑战你的全程纪录。个人排名比总用时，同分依次比较精准、穿环，最后按先到时间排序。')+
      head('个人周榜','前 20 名和自己')+
      podium(d.rows)+(d.rows.map(v=>individual(v,me,v.id===ui.windId,false,mine)).join('')||empty('port3','等第一位追风者','飞过风环，留下你的航迹。'))+
      note('每周一发放完赛信。接力还会计算个人每段最快用时，刷新一段就可能帮到队友。')
  }
  return {html,foot,tabs:['个人周榜','公会接力','上周荣誉']}
}
export function windCommand(ctx,link,ui,type,id,redraw,perform,focusRow){
  const st=link.state,s=ctx.state(),d=st?.regatta
  if(!d||ctx.page()?.key!=='regatta')return
  if(type==='windInfo'||type==='windSpot'){
    if(!d.rows.some(r=>r.id===id))return ctx.toast('榜单已刷新，请重新选择。')
    ui.windId=type==='windInfo'&&ui.windId===id?0:id
    redraw();focusRow?.('.sf-runner-'+id,!!ui.windId)
    return
  }
  if(type==='windWatch'||type==='windChase')return perform('windReplay',{week:d.week,id,watch:type==='windWatch'})
  if(type==='windPost'){
    const code=id?s.race.latest:s.race.records[3]
    if(!code)return ctx.toast('请先完成本周追风赛。')
    const f=openRun(code),guildId=st.me.guildId
    const prior=d.rows.find(v=>v.id===st.me.id)
    if(!gradeOf(f)||f.route.week!==d.week)return ctx.toast('只接受本周铜章或以上的完赛成绩。')
    const info=!guildId?'未加入公会，成绩计入个人榜。':prior?.pledged&&prior.pledged!==guildId?
      '本周接力已绑定原公会，本次仅更新个人成绩。':'同时参加「'+esc(st.guild.name)+'」接力。本周只能为一个公会出赛。'
    return ctx.confirm('提交飞行',note('用时 '+stamp(f.tick)+'　·　精准 '+f.perfect+'　·　穿环 '+f.passed)+
      note('本服玩家可以看到你的昵称、头像、成绩和最佳操作录影。')+note(info),'提交',()=>perform('windPost',{code,week:d.week,guildId}))
  }
}
