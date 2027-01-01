import {prefersQuiet} from './quiet.js'
import { device,handsetLink } from './handset.js'
import { createLink, publicSquad, acceptMail } from './social/link.js'
import {windPage,windCommand} from './social/regatta.js'
import { renderIslands } from './social/islands.js'
import { sbtn,act,networkBar,unclaimed,mailButton,gate,localFeed,rank,who,squadPreview,inPanel,credit,empty,meters,stateChanged,serverName,dateLabel } from './social/common.js'
import { img,esc,svg,bar,box,flex,row,head,pill,loot,note,banner,portrait,fmt,stamp } from './ui.js'
import { competitive, practice, shareCode,readCode } from './modes.js'
import { lineup,power } from './world.js'
import { tour,matchup,trainingRow,guildGrounds,works,rosterTools,contribution } from './social/field.js'

const socialPage=p=>p&&['chat','guild','arena','regatta'].includes(p.key)
const roles={leader:'会长',officer:'副会长',member:'成员'}
const controls=(...items)=>flex(items.join(''),'actions')
const maxRewards=s=>Math.max(0,5-s.today.duels)
const statusUser=(p)=>p.online?'<span class="soc-online"></span>':''
const time=ms=>stamp(ms,true)
const wrap=(html,foot='',tabs=null,title='')=>({html:inPanel(html),foot:foot?inPanel(foot):'',tabs,title,wallet:false})
const notice=(text)=>'<div class="soc-notice">'+svg('bell',16)+'<div class="grow">'+esc(text)+'</div></div>'
const nick=(me)=>box(flex(portrait(me.avatar)+'<div class="grow">'+who(me)+note('同步后公开本机昵称、头像与阵容。')+'</div>'+sbtn('profile','同步资料','sm blue')))
const opts=(names,cmd)=>'<div class="soc-options">'+names.map((x,i)=>sbtn(cmd+':'+i,esc(x),'sm blue')).join('')+'</div>'

function arena(s,p,link,ui){
  const tabs=['训练','排位','好友','战报']
  let html='',foot=''
  const st=link.state
  if(p.tab===1){
    html=banner('legion','天穹竞技场',link.online?esc(st.season)+' 赛季 · 每月重置':'同服异步排位')
    if(!link.online)html+=gate(link,s,'arena')
    else{
      const {me,players}=st
      html+=networkBar(link)+meters(['赛季积分',me.rating],['本服排名',me.rank||'未登记'],['挑战剩余',Math.max(0,10-me.daily.duels)+'/10'])+
        head('我的防守',me.registered?'已报名':'未报名')+
        box(squadPreview(competitive(me.registered?me.squad:publicSquad(s)),{showArmy:true,actions:me.registered?sbtn('withdraw','撤防','dark sm'):''})+
          (me.registered&&stateChanged(s,me,link.autoGuest)?note('本机阵容已变更，可重新登记。','bad'):'')+
          note('兵力按比例补齐至 18 人，统一军阶与装备。进攻使用当前阵容，离线后防守仍有效。'))+
          box(flex('<div class="grow"><b>排位生涯 · 主动获胜 '+fmt(me.attackWins||0)+' 场</b>'+note('每 5 胜寄出 2 风印，每 15 胜再寄 1 天穹敕印。')+'</div>'+sbtn('go:chat:2','邮箱','sm blue'))+bar((me.attackWins||0)%15,15,((me.attackWins||0)%15)+' / 15','blue'))+
          head('赛季排行',time(st.seasonEnd)+' 结算')+
          note('每日可挑战 10 次，同一对手最多 3 次。胜负由同服结算。')
      html+=players.map(u=>box(flex(rank(u.rank)+portrait(u.avatar)+'<div class="grow">'+statusUser(u)+who(u)+note(fmt(u.rating)+' 分 · '+u.wins+' 胜 '+u.losses+' 负')+'</div>'+
        (u.id===me.id?pill('自己','good'):sbtn('inspect:'+u.id,ui.target===u.id?'收起':'查看','sm blue')))+
          (ui.target===u.id&&u.id!==me.id?matchup(competitive(publicSquad(s)),competitive(u.squad),sbtn('duel:'+u.id,!me.registered?'请先登记防守':me.daily.duels>=10?'今日挑战已用完':'挑战','wide',!me.registered||me.daily.duels>=10),true):''))).join('')||empty('cup','暂无参赛领主','登记队伍，等同服伙伴来挑战。')
      foot=flex(sbtn('go:army:2','调整阵型','blue')+sbtn('register',me.registered?'更新防守':'登记防守','grow'))
    }
  }else if(p.tab===2){
    html=banner('guild','好友切磋','交换阵容码，离线也能交锋。')+head('我的出战阵容')+
      box(squadPreview(competitive(publicSquad(s)))+'<textarea class="soc-code" id="soc-code" aria-label="我的阵容码" readonly rows="2">'+esc(shareCode(s))+'</textarea>'+
       controls(sbtn('copy','复制阵容码','blue')))+
      head('好友阵容')+note('阵容码只含昵称、头像、英雄、兵种、阵型及龙种。双方属性统一，切磋不改变同服排名。')+
      (ui.friend?box('<b>'+esc(ui.friend.name)+'</b>'+matchup(competitive(publicSquad(s)),competitive(ui.friend),sbtn('friend','切磋','wide'),true)):'')
    foot=sbtn('read','粘贴好友阵容码','wide')
  }else if(p.tab===3){
    if(link.online){
      html=networkBar(link)+head('同服攻防记录','含防守 · 最近 20 场')+
        (st.matches.map(m=>{
          const attack=m.attackerId===st.me.id,win=attack?!!m.win:!m.win,delta=attack?m.delta:-m.delta
          return box(flex(pill(attack?'进攻':'防守','blue')+'<div class="grow"><b>'+esc(attack?m.defender:m.attacker)+'</b>'+note(time(m.at))+'</div>'+pill((win?'胜 ':'负 ')+(delta>0?'+':'')+delta,win?'good':'red')+sbtn('replay:'+m.id,'回放','sm blue')))
        }).join('')||note('登记防守，参与排位后可回看每一场攻防。'))
    }
    html+=head('本机对战记录','最近 20 场')+(s.arena.history.map(m=>box(flex('<div class="grow"><b>'+esc(m.name)+'</b>'+note(({online:'同服',share:'好友',practice:'训练'})[m.source]+' · '+time(m.at))+'</div>'+pill(m.win?'胜利':'落败',m.win?'good':'red')))).join('')||empty('cup','暂无战报','完成第一场训练，留下你的战绩。'))
  }else{
    const mine=lineup(s)
    html=banner('legion','王城演武场','训练对手由本机生成，可随时刷新。')+
      meters(['我的战力',fmt(power(mine))],['本机胜场',s.arena.wins],['今日剩余奖励',maxRewards(s)+'/5'])+
      head('选择训练对手','全程自动')+[0,1,2].map(i=>trainingRow(mine,practice(s,i),i,ui.scout===i)).join('')+note('每日前五场对战可得勋章和星珀。训练、好友及本机观看的同服挑战共用次数。训练不计入同服排位。')
    foot=flex(sbtn('shuffle',svg('refresh',15)+' 换一批','blue')+sbtn('go:arena:1','同服排位','grow'))
  }
  return wrap(html,foot,tabs,'竞技场')
}
function guildList(st){
  return head('公会周榜','每周一零点刷新')+(st.guilds.map(g=>box(flex(rank(g.rank)+'<div class="grow"><b>'+esc(g.name)+'</b> '+pill('Lv.'+g.level,'blue')+note('会长 '+esc(g.leader)+' · '+g.count+'/'+g.capacity+' 人')+note('本周 '+fmt(g.weekly)+' 积分 · 击破 '+g.kills+' 次')+'</div>'+
    (st.guild?st.guild.id===g.id?pill('本会','good'):'':sbtn('join:'+g.id,g.count>=g.capacity?'已满':'加入','sm',g.count>=g.capacity))))).join('')||empty('pass','同服还没有公会','创建公会，成为首位会长。'))
}
function guild(s,p,link,ui){
  const title='公会'
  if(!link.online)return wrap(tour(ui.tour)+gate(link,s,'guild'),'',null,title)
  const st=link.state,{me,guild:g}=st
  if(!g)return wrap(networkBar(link)+tour(ui.tour)+guildList(st),sbtn('create','创建公会','wide shine'),null,title)
  const leader=me.role==='leader',manage=leader||me.role==='officer',daily=me.daily,a=g.actions
  const tabs=['大厅','建设','讨伐','商店','成员']
  if(g.war)tabs.push('争夺')
  const gain=cfg=>'<div class="soc-yield"><span>贡献币 +'+cfg.credit+'</span><span>资金 +'+cfg.treasury+'</span><span>周积分 +'+cfg.points+'</span></div>'
  const treasury=()=>meters(['公会资金',fmt(g.treasury)],['个人贡献币',fmt(me.credit)],['征战增益','+'+Number((g.pveBonus*100).toFixed(1))+'%'])
  const targets=()=>head('全会每周协作',time(st.weekEnd)+' 结算')+note('本周个人贡献大于 0 可领取达标奖励，奖励寄入邮箱。')+g.goals.map(v=>box(flex('<div class="grow"><b>周积分 '+fmt(v.target)+'</b>'+loot(v.items)+'</div>'+sbtn('goal:'+v.id,v.claimed?'已领取':'领取','sm',v.claimed||g.weekly<v.target||!me.weekly))+bar(g.weekly,v.target,fmt(g.weekly)+' / '+fmt(v.target),'blue'))).join('')
  let html=networkBar(link),foot=flex(sbtn('go:chat:1','公会频道','grow blue')+mailButton(link))
  if(p.tab===5&&g.war){
    const war=renderIslands(st,ui)
    html+=war.html;foot=war.foot
  }else if(p.tab===1){
    html+=guildGrounds(g,me,ui.facility,true)+treasury()+head('建筑升级',manage?'点地图选择建筑':'仅会长与副会长可升级')+
      works(g,manage,ui.facility)+
      head('每日捐献')+row('wood','派遣物资车',gain(a.donate),sbtn('donate',daily.donations>=3?'已派完':'派遣 '+(3-daily.donations)+'/3','sm',daily.donations>=3),'sf-delivery')+note('物资车使用公会额度，不消耗本机材料。')
  }else if(p.tab===2){
    const b=g.boss
    html+=box('<div class="soc-boss">'+img(b.pic)+'<div><b>Lv.'+b.level+' '+esc(b.name)+'</b>'+note('同服共享血量 · 已击破 '+g.kills+' 次')+'</div></div>'+bar(b.hp,b.max,fmt(b.hp)+' / '+fmt(b.max),'red')+gain(a.raid)+loot(a.raid.items)+note('使用当前阵容，统一军阶和装备。服务器自动结算，奖励寄至邮箱。'))+
      (ui.raid?box('<b>上次讨伐 · '+(ui.raid.killed?'击破首领':'造成 '+fmt(ui.raid.damage)+' 伤害')+'</b>'+note('实际扣血以本层剩余生命为限。')+controls(sbtn('raidReplay','观看回放','sm blue'))):'')+
      head('出战阵容')+box(squadPreview(competitive(publicSquad(s))))+targets()
    foot=flex(sbtn('go:army:2','调整阵型','blue')+sbtn('raid',daily.raids>=2?'今日已讨伐':'讨伐 '+(2-daily.raids)+'/2','grow',daily.raids>=2))
  }else if(p.tab===3){
    html+=banner('market','贡献商店','换会保留贡献币，兑换次数按周刷新。')+flex('<b>可用 '+credit(me.credit)+'</b>'+mailButton(link),'spread')+
      g.shop.map(x=>row(x.pic,esc(x.name),loot(x.items)+note('本周剩余 '+(x.limit-x.count)+' / '+x.limit),sbtn('buy:'+x.id,x.count>=x.limit?'售罄':credit(x.cost),'sm',x.count>=x.limit||x.cost>me.credit))).join('')+targets()
  }else if(p.tab===4){
    const roster=rosterTools(g.members,ui.membersBy||0)
    html+=head('成员名册',g.count+'/'+g.capacity+' 人 · '+g.members.filter(m=>m.online).length+' 在线')+
      roster.html+roster.sorted.map(m=>{
        const ctrl=m.id!==me.id&&(leader||manage&&m.role==='member')
        return box(flex(portrait(m.avatar)+'<div class="grow">'+statusUser(m)+who(m)+' '+pill(roles[m.role],m.role==='leader'?'':'blue')+note('本周 '+fmt(m.weekly)+' · 累计 '+fmt(m.contribution))+contribution(m,roster.highest)+'</div>'+(ctrl?sbtn('member:'+m.id,ui.member===m.id?'收起':'管理','sm blue'):m.id===me.id?pill('我','good'):''))+
          (ctrl&&ui.member===m.id?controls(leader?sbtn((m.role==='officer'?'demote':'promote')+':'+m.id,m.role==='officer'?'取消副职':'设为副会长'):'',leader?sbtn('transfer:'+m.id,'交接','sm blue'):'',sbtn('kick:'+m.id,'移出','sm red')):''),'sf-member'+(m.id===me.id?' own':''))
      }).join('')+head('公会动态')+'<div class="sf-journal">'+g.logs.map(m=>'<div><time>'+time(m.at)+'</time>'+esc(m.text)+'</div>').join('')+'</div>'
    foot=leader?g.count>1?note('会长须先交接职位才能退出公会。','center'):sbtn('dissolve','解散公会','wide red'):sbtn('leave','退出公会','wide dark')
  }else{
    html+='<div class="sf-hall-name">'+img('ensign')+'<b>'+esc(g.name)+'</b><small>Lv.'+g.level+' · '+g.count+'/'+g.capacity+' 人 · '+roles[me.role]+'</small></div>'+guildGrounds(g,me)+notice(g.notice)+
       (manage?flex(sbtn('notices',ui.notices?'收起公告':'更换公告','sm blue'),'soc-edit')+(ui.notices?opts(st.notices,'notice'):''):'')+
       treasury()+(g.war?act('go:guild:5',img('journey')+'<span><b>浮岛争夺</b><small>占领 '+g.war.islands.filter(x=>x.guildId===g.id).length+' / '+g.war.islands.length+' · 今日可进攻 '+Math.max(0,g.war.limit-g.war.attacks)+' 次</small></span>'+svg('right',19),'soc-war-door'):'')+
       (st.regatta?act('go:regatta:1',img('airteam')+'<span><b>三棒接力</b><small>本会 '+st.regatta.members.length+' 位飞手 · 每周追风赛</small></span>'+svg('right',19),'soc-war-door'):'')+
       head('每日事务','北京时间零点刷新')+
       row('gift','公会签到',gain(a.sign),sbtn('sign',daily.signed?'已签到':'签到','sm',daily.signed))+
       row('wood','派遣物资车',gain(a.donate),sbtn('donate',daily.donations>=3?'已派完':'捐献 '+(3-daily.donations)+'/3','sm',daily.donations>=3),'sf-delivery')+
       row('m15','共享首领',gain(a.raid),sbtn('go:guild:2','前往 '+(2-daily.raids)+'/2','sm blue'))+
       head('本周战绩')+meters(['周排名',g.rank],['公会周积分',g.weekly],['我的周贡献',me.weekly])+controls(sbtn('go:guild:3','每周奖励','sm blue'),sbtn('leaderboard',ui.guilds?'收起排行':'公会排行','sm blue'))+
       (ui.guilds?guildList(st):'')
  }
  return wrap(html,foot,tabs,title)
}
function chat(s,p,link,ui){
  const tabs=['世界','公会','邮箱']
  if(!link.online)return wrap((p.tab===0?localFeed(s):banner('guild',p.tab===2?'联机邮箱':'公会频道','共同战斗，分享胜果。'))+gate(link,s,'chat'),'',tabs,'消息频道')
  const st=link.state,{me}=st
  let html=networkBar(link),foot=''
  if(p.tab===2){
    const n=unclaimed(link),filter=ui.mailBy||0
    const messages=st.mail.filter(m=>!filter||(filter===2)===!!m.claimed)
    html+='<div class="sf-post">'+img('postDesk')+'<b>联机邮箱</b><small>'+n+' 封待领取</small></div>'+
      '<div class="soc-war-nav sf-filter">'+['全部','待领取','已领取'].map((title,i)=>act('mailBy:'+i,title,'soc-war-option'+(filter===i?' chosen':''))).join('')+'</div>'+
      (messages.map(m=>box(flex(img(m.claimed?'letters':'parcel','row-pic')+'<div class="grow"><b>'+esc(m.title)+'</b>'+note(dateLabel(m.at,st.now))+'</div>'+sbtn('claim:'+m.id,m.claimed?'已领取':'领取','sm',m.claimed))+note(esc(m.text))+loot(m.items),'sf-letter'+(m.claimed?' claimed':''))).join('')||
       empty('mailship',['暂无邮件','已全部领取','还没有已领的信件'][filter],filter?'可切换回全部邮件。':'公会和赛季奖励会送到这里。'))
    foot=sbtn('claimAll','一键领取'+(n?' ('+n+')':''),'wide',!n)
  }else if(p.tab===1&&!st.guild){
    html+=empty('pass','尚未加入公会','加入公会后可与伙伴沟通。',sbtn('go:guild:0','前往公会','sm blue'))
  }else{
    const ch=p.tab===1?'guild':'world'
    const msgs=st.channels[ch]
    html+='<div class="sf-post">'+img(ch==='world'?'mailhouse':'guild')+'<b>'+(ch==='world'?'世界频道':esc(st.guild.name))+'</b><small>新消息在上方</small></div>'+(stateChanged(s,me)?nick(me):'')+
      (msgs.length?[...msgs].reverse().map(m=>'<div class="soc-chat '+(m.playerId===me.id?'own':'')+'">'+portrait(m.avatar)+'<div class="grow"><small>'+esc(m.name)+' · '+dateLabel(m.at,st.now)+'</small><div>'+esc(m.text)+'</div></div></div>').join(''):empty('quest','这里还很安静','选择一句快捷消息，和同服队友打个招呼。'))
    foot=(ui.phrases?opts(st.phrases,'chat:'+ch):'')+flex(sbtn('phrases',svg('chat',16)+(ui.phrases?'收起短语':'快捷发言'),'grow blue')+mailButton(link))
  }
  return wrap(html,foot,tabs,'消息频道')
}

export function createSocial(ctx){
  const ui={}
  const redraw=()=>{if(socialPage(ctx.page()))ctx.refresh()}
  const hosted=globalThis.location?.protocol==='https:'&&globalThis.ISLAND_OPS?.autoGuest!==false
  const link=createLink({onChange:redraw,getWorld:ctx.state,...(device?handsetLink():hosted?{autoGuest:true,maxFailures:4}:{})})
  function panel(p){
    if(p.key==='regatta'){
      const page=windPage(ctx.state(),p,link,ui)
      return wrap(page.html,page.foot,page.tabs,'追风联赛')
    }
    if(p.key==='arena')return arena(ctx.state(),p,link,ui)
    if(p.key==='guild')return guild(ctx.state(),p,link,ui)
    return chat(ctx.state(),p,link,ui)
  }
  function ticker(){
    if(link.status==='offline')return '网络已断开 · 联网后自动同步，单机可继续游玩'
    if(link.status==='paused')return link.autoGuest?'重连已暂停 · 点击重试':'重连已暂停 · 点击核对同服地址'
    if(link.status==='lost')return '暂时联系不上同服 · 点击检查连接'
    if(!link.online)return ''
    if(link.pending&&!link.busy)return '联机驿站 · 点击取回上次操作结果'
    if(link.recovering)return '网络波动 · 正在同步同服消息'
    const st=link.state,n=unclaimed(link)
    if(n)return '联机邮箱 · '+n+' 封奖励等待领取'
    const last=st.channels.world.at(-1)
    return last?'世界 · '+last.name+'　'+last.text:serverName()+' · '+st.online+' 人在线，点击打开消息频道'
  }
  const bonus=()=>link.online?Number(link.state.me.pveBonus||0):0
  function focusRow(selector,show=true){
    const element=globalThis.document?.querySelector('.sheet-main '+selector)
    if(!element)return
    const moving=!prefersQuiet(ctx.state())
    element.scrollIntoView({block:'nearest',behavior:moving?'smooth':'auto'})
    if(show&&moving)element.animate?.([{opacity:.66,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:235,easing:'ease-out'})
  }
  function go(key,tab=0){
    const page=ctx.page()
    if(page?.key===key){
      page.tab=tab;redraw()
      const scroll=document.querySelector('.sheet-main')
      if(scroll)scroll.scrollTop=0
    }else ctx.open(key,tab)
  }
  async function perform(type,fields={}){
    if(link.busy)return
    const before=ctx.page()
    try{
      const {body,result,repeated}=await link.send(type,fields,type==='retry')
      const op=body.type
      if(op==='claim'||op==='claimAll'){
        const claimed=acceptMail(ctx,link.state.me,result)
        link.acknowledge(body.rid)
        if(!claimed)ctx.toast('邮件已处理。')
        return
      }
      link.acknowledge(body.rid)
      if(['replay','duel','attackIsland','replayIsland'].includes(op)){
        const d=result.duel
        const island=op.endsWith('Island')
        if(d&&ctx.page()===before&&before?.key===(island?'guild':'arena')){
          ctx.fight({player:d.player,opponent:d.opponent,seed:d.seed,source:'online',replayOnly:op!=='duel'||repeated})
        }else ctx.toast('对战已结算，可在'+(island?'浮岛争夺':'竞技场')+'战报中查看。')
        return
      }
      if(op==='windReplay'){
        if(ctx.page()===before&&before?.key==='regatta'&&!repeated)ctx.race(result.code,result.watch)
        else ctx.toast('录影已刷新，请在周榜选择对飞或回放。')
        return
      }
      if(op==='raid'){
        ui.raid=result.raid
        redraw()
        if(ctx.page()===before&&before?.key==='guild'){
          ctx.confirm('公会讨伐',img('m15','large-info')+note('对第 '+ui.raid.level+' 层造成 '+fmt(ui.raid.damage)+' 伤害。'+(ui.raid.killed?'首领已击破！':'剩余 '+fmt(ui.raid.remaining)+' 生命。'))+note('本次奖励已寄到邮箱。'),'回放',()=>handle('raidReplay'))
          return
        }
      }
      if(['create','join','leave','dissolve'].includes(op)){
        ui.member=0;ui.raid=null;ui.facility='';ui.membersBy=0;ui.mailBy=0
        if(ctx.page()?.key==='guild')go('guild')
      }
      if(op==='notice')ui.notices=false
      if(op==='chat')ui.phrases=false
      redraw()
      if(result.message)ctx.toast(result.message)
    }catch(e){ctx.toast(e.message||'请求未完成，请重试。')}
  }
  async function handle(type,a,b){
    const s=ctx.state(),st=link.state,g=st?.guild,id=Number(a)
    if(type==='go'){
      if(a==='chat'&&b==='2')ui.mailBy=0
      return go(a,Number(b)||0)
    }
    if(type==='tour'&&ctx.page()?.key==='guild'){
      ui.tour=a;redraw();focusRow('.sf-tour');return
    }
    if(type==='scout'&&[0,1,2].includes(id)){
      ui.scout=ui.scout===id?-1:id;redraw();focusRow('.sf-foe.sf-tier-'+id,ui.scout===id);return
    }
    if(type==='shuffle'){ui.scout=-1;s.arena.refresh++;ctx.save();redraw();return}
    if(type==='practice')return ctx.fight({opponent:practice(s,id),source:'practice'})
    if(type==='copy'){
      const el=document.getElementById('soc-code')
      try{await navigator.clipboard.writeText(shareCode(s));ctx.toast('阵容码已复制。')}
      catch{el?.focus();el?.select();ctx.toast('已选中，请长按复制阵容码。')}
      return
    }
    if(type==='read')return ctx.input('好友阵容码','粘贴以 DW1- 开头的完整阵容码。','',1024,value=>{
      const friend=readCode(value.trim())
      if(!friend)return ctx.toast('阵容码无效，请核对后重试。')
      ui.friend=friend;redraw()
      document.querySelector('[data-a="social:friend"]')?.scrollIntoView({block:'nearest'})
    })
    if(type==='friend'&&ui.friend)return ctx.fight({player:competitive(publicSquad(s)),opponent:competitive(ui.friend),source:'share'})
    if(type==='connect'||type==='sync'){
      if(link.busy)return
      const ok=await link.connect(link.status==='expired')
      ctx.toast(ok?(type==='sync'?'已刷新同服状态':'欢迎来到'+serverName()):link.error||'请从联机版进入。')
      return
    }
    if(!link.online)return ctx.toast('请先进入同服。')
    if(type.startsWith('wind'))return windCommand(ctx,link,ui,type,id,redraw,perform,focusRow)
    if(type==='warBoard'||type==='islandDetail'){
      ui[type==='warBoard'?'warBoard':'island']=id
      redraw()
      if(type==='warBoard')document.querySelector('.sheet-main')?.scrollTo(0,0)
      return
    }
    if(type==='attackIsland'||type==='dispatchIsland'){
      const base=g?.war?.islands.find(x=>x.id===id)
      if(!base)return ctx.toast('据点状态已更新。')
      const attack=type==='attackIsland'
      const fields={id,revision:base.revision,squad:publicSquad(s)}
      return ctx.confirm(attack?'进攻据点':'换防据点',inPanel(note('目标 · '+esc(base.name))+
        squadPreview(competitive(fields.squad))+note(attack?'确认后消耗 1 次进攻，胜利将自动驻守。':'确认后将消耗 1 次换防并替换原驻守队伍。')),attack?'出击':'换防',()=>perform(type,fields))
    }
    if(type==='replayIsland')return perform(type,{id})
    if(type==='facility'&&g?.buildings.some(b=>b.id===a)){
      ui.facility=a
      if(ctx.page()?.tab!==1)go('guild',1)
      else redraw()
      focusRow('.sf-works.chosen');return
    }
    if(type==='supplyDock'&&g)return focusRow('.sf-delivery')
    if(type==='mailBy'&&[0,1,2].includes(id)){
      ui.mailBy=id;redraw();focusRow('.sf-letter');return
    }
    if(type==='membersBy'&&[0,1,2].includes(id)){
      ui.membersBy=id;redraw();focusRow('.sf-member');return
    }
    if(type==='create')return ctx.input('创建公会','输入 2 到 10 个字的公会名，勿填写个人信息。','',10,value=>perform('create',{name:value.trim()}))
    if(type==='inspect'||type==='member'){const key=type==='inspect'?'target':'member';ui[key]=ui[key]===id?0:id;redraw()
      if(ui[key])focusRow(type==='inspect'?'.sf-match':'.sf-member .actions')
      return}
    if(type==='notices'||type==='leaderboard'||type==='phrases'){const key=type==='leaderboard'?'guilds':type;ui[key]=!ui[key];redraw();return}
    if(type==='join')return perform(type,{guildId:id})
    if(type==='notice')return perform(type,{index:id})
    if(type==='chat')return perform(type,{channel:a,index:Number(b)})
    if(['register','profile','raid'].includes(type))return perform(type,{squad:publicSquad(s)})
    if(type==='raidReplay'&&ui.raid){
      const {player,n,seed}=ui.raid
      return ctx.replayRaid({player,n,seed})
    }
    if(type==='duel')return perform(type,{target:id,squad:publicSquad(s)})
    if(['goal','claim','replay'].includes(type))return perform(type,{id})
    if(['sign','donate','claimAll','retry'].includes(type))return perform(type)
    const member=g?.members.find(m=>m.id===id)
    const item=g?.shop.find(x=>x.id===id)
    const building=g?.buildings.find(x=>x.id===a)
    const phrases={
      dissolve:['解散公会','将永久解散公会，清除全部建筑和公会进度。'],
      leave:['退出公会','公会增益将失效，本会贡献清零，已持有的贡献币保留。'],
      withdraw:['撤下防守','暂停接受同服挑战，本季积分保留。'],
      buy:['确认兑换',item?'花费 '+item.cost+' 贡献币兑换 '+esc(item.name)+'，奖励寄至邮箱。':'',{id}],
      build:['升级建筑',building?'花费 '+building.cost+' 公会资金升级 '+esc(building.name)+'。':'',{building:a}],
      transfer:['交接会长','将会长职位交给 '+esc(member?.name)+'，你将成为副会长。',{target:id}],
      promote:['任命副会长','授予 '+esc(member?.name)+' 升级建筑和管理成员的权限。',{target:id}],
      demote:['取消副会长','将 '+esc(member?.name)+' 调整为普通成员。',{target:id}],
      kick:['移出成员','将 '+esc(member?.name)+' 移出公会。',{target:id}]
    }
    const dialog=phrases[type]
    if(dialog)return ctx.confirm(dialog[0],note(dialog[1]),'确认',()=>perform(type,dialog[2]))
  }
  return {start:link.start,stop:link.stop,bonus,ticker,panel,handle}
}
