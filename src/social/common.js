import {device,address} from '../handset.js'
import {svg,esc,img,inspectAttrs,action,btn,bar,box,flex,note,pill,portrait,fmt,stamp,head,banner,loot} from '../ui.js'
import {HEROES,DRAGONS,TACTICS,TROOPS} from '../content.js'
import {power,unlocked,level,sum} from '../world.js'
import {publicSquad} from './link.js'

export const serverName=()=>String(globalThis.ISLAND_OPS?.serverName||'风铃港').slice(0,16)
export const who = p=>'<b>'+esc(p.name)+'</b> <small class="soc-id">#'+Number(p.id)+'</small>'
export const rank = n=>'<span class="soc-rank r'+Math.min(4,n)+'">'+(n>0?n:'—')+'</span>'
export const asId = n=>String(Math.max(0,parseInt(n,10)||0))
export const sbtn=(id,label,cls='sm',disabled=false)=>btn('social:'+id,label,cls,disabled)
export const act=(id,label,cls='',title='',off=false)=>action('social:'+id,label,cls,title,off)
export const inPanel=html=>'<div class="soc">'+html+'</div>'
export const icoBtn=(id,icon,label)=>act(id,svg(icon,16),'soc-mini',label)
export const meter=(label,v,icon='')=>'<div>'+(icon?img(icon):'')+'<b>'+v+'</b><small>'+label+'</small></div>'
export const meters=(...values)=>'<div class="soc-values">'+values.map(v=>meter(...v)).join('')+'</div>'
export const center=(html)=>flex(html,'center')
export const item=(k,n)=>'<span class="soc-item">'+img(k)+fmt(n)+'</span>'
export const credit=n=>item('pass',n)
export const unclaimed=link=>link.online?link.state.mail.filter(m=>!m.claimed).length:0
export const badgeCount=n=>n>0?'<small class="soc-red">'+Math.min(n,99)+'</small>':''
export const mailButton=link=>sbtn('go:chat:2',svg('msg',16)+' 邮箱'+badgeCount(unclaimed(link)),'sm blue')
export const stateChanged=(s,me,squadOnly=false)=>JSON.stringify(publicSquad(s))!==JSON.stringify({
  name:squadOnly?s.name:me.squad.name,avatar:squadOnly?s.avatar:me.squad.avatar,team:me.squad.team,army:me.squad.army,formation:me.squad.formation,dragon:me.squad.dragon
})
export const dateLabel=(at,now)=>stamp(at,Math.floor((at+28800000)/86400000)!==Math.floor((now+28800000)/86400000))
export const empty=(pic,title,sub,extra='')=>'<div class="soc-empty">'+img(pic)+'<b>'+title+'</b>'+note(sub)+extra+'</div>'
export const toggle=(command,title,opened)=>act(command,title+svg(opened?'close':'right',15),'soc-link')

export function squadPreview(squad,{label='',actions='',showArmy=true,showPower=true}={}){
  const names=squad.team.map(i=>HEROES[i].name).join('、')
  const formation=TACTICS[squad.formation][0]
  const dragon=squad.dragon>=0?DRAGONS[squad.dragon].name:'无龙'
  return '<div class="soc-squad">'+
    (label?'<b>'+label+'</b>':'')+
    flex('<div class="soc-faces">'+squad.team.map(i=>'<span'+inspectAttrs('hero:'+i)+' aria-label="查看'+HEROES[i].name+'">'+portrait(i)+'</span>').join('')+
      (squad.dragon>=0?'<span class="sf-dragon"'+inspectAttrs('dragon:'+squad.dragon)+' aria-label="查看'+DRAGONS[squad.dragon].name+'">'+img(DRAGONS[squad.dragon].pic)+'</span>':'')+'</div>'+
      '<div class="grow">'+(showPower?'<strong>'+img('swords')+fmt(power(squad))+'</strong>':'<b>'+esc(squad.name)+'</b>')+
        note(formation+' · '+dragon)+'</div>'+actions)+
    (showArmy?'<div class="soc-army" aria-label="'+esc(names)+'">'+squad.army.map((n,i)=>n?'<span'+inspectAttrs('troop:'+i)+' aria-label="查看'+TROOPS[i].name+'">'+img('u'+i,'',TROOPS[i].name)+'× '+n+'</span>':'').join('')+(sum(squad.army)?'':'未派遣士兵')+'</div>':'')+
    '</div>'
}

export function gate(link,s,type){
  const local=type==='arena'
  const expired=link.status==='expired',offline=link.status==='offline'
  const caption=type==='regatta'?'追风赛个人周榜和三人公会接力。':local?'同服排位、真实防守阵容与赛季榜。':type==='guild'?'共建公会、讨伐首领，与好友一起领奖。':'世界频道、公会密语与同服邮件。'
  if(link.status==='file'){
    const line={arena:'演武场可随时练习。接入游戏服后，排名会随赛季更新。',guild:'点选上方建筑参观领地。接入游戏服后可加入公会，共建领地、讨伐首领。',chat:'接入游戏服后可收取来信，和同服领主交流。',regatta:'个人赛道已开放。接入游戏服后可参加周榜与公会接力。'}
    const action=local?sbtn('go:arena:0','前往演武场','blue'):type==='guild'&&unlocked(s,'arena')?sbtn('go:arena:2','好友切磋','blue'):''
    return box(flex(img(local?'cup':'map','row-pic')+'<div class="grow"><b>离线试玩</b>'+note(line[type])+'</div>'+action),'soc-gate-box')
  }
  const headline=expired?'身份已失效':offline?'等待网络恢复':link.status==='paused'?'重连已暂停':link.status==='lost'?'暂时失联':link.status==='incompatible'?'版本不兼容':'进入同服'
  const b=link.busy?'连接中…':offline?'联网后自动恢复':expired?'重新进入':['paused','lost'].includes(link.status)?'重新连接':'进入同服'
  const controls=sbtn('connect',b,'wide '+(link.busy||offline?'dark':'blue'),!!link.busy||offline)
  const text=link.autoGuest?note('自动以旅人身份进入'+esc(serverName())+'。可在消息频道主动同步昵称、头像与阵容。'):
    device?'<b>'+esc(address()||'试玩服')+'</b>'+note('通过游戏设置可切换服务器。进入同服会公开昵称、头像和阵容。'):
    note('以当前领主身份连接，公开昵称、头像和阵容。联机身份保存在本浏览器。请勿使用真实姓名。')
  return box(flex(img('pass','row-pic')+'<div class="grow"><b>'+headline+'</b>'+note(caption)+'</div>')+
      (link.error?note(esc(link.error),'bad'):'')+
      (link.pending?note('上次操作待核对，连接后可取回结果。'):'')+
      '<div class="soc-gate">'+text+'</div>'+controls+(device&&!link.autoGuest&&['paused','lost','incompatible','expired'].includes(link.status)?btn('lan','更换同服地址','wide dark'):''),'soc-gate-box')
}

export function networkBar(link){
  if(!link.online)return ''
  const {me,online}=link.state
  return flex('<div class="grow"><span class="soc-online"></span><b>'+esc(serverName())+'</b> · '+Number(online)+' 在线 '+pill('体验服','blue')+'</div>'+
    '<small class="soc-id">#'+Number(me.id)+'</small>'+icoBtn('sync','refresh','刷新联机状态'),'soc-status')+
    (link.recovering?note(esc(link.error)):'')+
    (!link.durable?note('此浏览器未开启本地存储，关闭页面后无法找回联机身份。','bad'):'')+
    (link.pending&&!link.busy?box(note('上次命令的结果还未确认。')+sbtn('retry','取回操作结果','wide'),'soc-delayed'):'')
}

export function localFeed(s){
  return banner('journey',esc(serverName())+' · 驿站','本地快报 · 领主 '+esc(s.name))+
    meters(['领主等级',level(s)],['已通关',s.stage],['战斗胜场',s.stats.wins||0])+
    head('浮岛简报')+
    box(flex(img('gift','row-pic')+'<div class="grow"><b>七日补给</b>'+note(s.today.login?'已签到 '+s.loginDays+' 天，明日继续。':'今天的签到补给已备好。')+'</div>'+sbtn('go:event:0','查看','sm blue')))+
    box(flex(img('swords','row-pic')+'<div class="grow"><b>军团战报</b>'+note('累计击败 '+fmt(s.stats.kills||0)+' 只魔物。')+'</div>'+sbtn('go:profile:1','查看','sm blue')))
}
