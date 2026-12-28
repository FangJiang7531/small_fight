import {device,address} from './handset.js'
import {huntLink,huntPanel} from './hunt/panel.js'
import {raceLink,racePanel} from './race/panel.js'
import {skyPanel,chartLink} from './sky/panel.js'
import {bondBar} from './bond-panel.js'
import {rankGlyph,brackets} from './rank-art.js'
import {riftPanel} from './rift-panel.js'
import {gallery,collectionTitle} from './collection.js'
import {QUALITY} from './chronicle.js'
import * as W from './world.js'
import {ITEM_QUALITY,HERO_QUALITY,PACK_PICS,ITEMS,FEATURES,TROOPS,HEROES,DRAGONS,TACTICS,GEAR,TECH,DAILIES,PACKS,LOGIN,EXCHANGE,PERKS,FOES,BLESS,CHAPTERS} from './content.js'
import {MODE_NAMES,RULES,routes,practice} from './modes.js'
import {enemyConfig,WEATHER,weatherId} from './battle.js'
import {targets,calendar,milestones,festivalPrize,ensureEvent,dateString} from './ops.js'
import {img,esc,svg,action,btn,bar,box,flex,head,row,pill,loot,note,cost,res,rewards,dot,banner,portrait,roleColors,switcher,fmt,stamp,num,lockedText} from './ui.js'

const full=(act,label,style='')=>btn(act,label,'wide '+style)
const nav=(k,label,pic=k)=>action('open:'+k,img(pic)+'<b>'+label+'</b>','shortcut')
const stats=(...pairs)=>'<div class="numbers">'+pairs.map(([k,v])=>'<div><b>'+v+'</b><small>'+k+'</small></div>').join('')+'</div>'
const picname=(pic,name)=>img(pic)+' '+name
const hpos=(s,i)=>s.team.includes(i)
const broken=(s,k)=>lockedText(s,k)
export function team(s,edit=false){
  return '<div class="squad">'+W.arr(W.slots(s),i=>{
    const id=s.team[i]
    if(id===undefined)return action('open:heroes',svg('plus',24),'empty','添加英雄')
    return action(edit?'line:'+id:'hero:'+id,portrait(id)+'<small>Lv.'+s.heroes[id]+'</small>','','查看'+HEROES[id].name)
  }).join('')+(W.unlocked(s,'dragon')?action('open:dragon',img(DRAGONS[s.dragon].pic)+'<small>Lv.'+s.dragons[s.dragon]+'</small>','team-dragon'):'')+
  '<div class="grow"><b>'+img('swords')+' '+fmt(W.force(s))+'</b>'+note(TACTICS[s.formation][0]+' · '+W.troopCount(s)+' 名士兵')+'</div></div>'
}
export function trainingCard(s,kind,i,name,pic,extra=''){
  const f=W.upgradeInfo(s,kind,i),maxed=f.lv>=f.max
  const label=maxed?'上限':!f.lv&&kind==='dragons'?'唤醒':'升级'
  const text=extra||f.desc
  return row(pic,name+' '+pill('Lv.'+f.lv,'blue'),note(text)+(maxed?note('当前上限 '+f.max+' 级'):cost(s,f.cost)),btn('up:'+kind+':'+i,label,'sm',!f.open||maxed))
}
function castle(s){
  const k=W.upgradeInfo(s,'keep')
  return {
    html:banner('haven','王城 · Lv.'+s.keep,'风铃港的中心，军团出发的地方。')+
      stats(['编制上限',W.teamCap(s)],['英雄上限',W.heroCap(s)+' 级'],['领主等级',W.level(s)])+
      head('王城扩建')+
      box(flex(img('crown','row-pic')+'<div class="grow"><b>王城 '+s.keep+' 级</b>'+note('每级全军基础生命、攻击 +11.5%。提升采集、英雄与兵种上限。')+'</div>')+(s.keep>=k.max?note('目前已达上限，推进战役或提升领主等级。','bad'):cost(s,k.cost))+flex(btn('up:keep:0','升级王城','wide',s.keep>=k.max),'actions'))+
      head('生产建筑')+trainingCard(s,'farm',0,'风车农场','food','粮食与木材采集量提升')+trainingCard(s,'mine',0,'辉泉','coin','辉露采集量提升')+
      head('城市管理')+'<div class="quick">'+nav('forge','锻造','hammer')+nav('research','学院','book')+nav('auto','管家','auto')+nav('guild','公会','pass')+'</div>'
  }
}
function army(s,p){
  const n=W.troopCount(s),cap=W.teamCap(s)
  let html=banner('legion','王国军团',n+' / '+cap+' 兵力 · 战后全员归队')
  if(p.tab===0){
    html+=note('训练加入队伍，满编后可遣返。遣返返还全部训练资源。')
    html+=TROOPS.map((t,i)=>{
      const locked=s.stage<t.gate
      const controls=locked?pill(W.stageTag(t.gate)+' 开放'):flex(btn('train:'+i+':-1','−','sm dark',!s.army[i])+btn('train:'+i+':1','训练','sm',n>=cap)+btn('train:'+i+':5','+5','sm blue',n>=cap),'train')
      return box(flex(img(t.pic,'unit-pic')+'<div class="grow"><b>'+t.name+' × '+s.army[i]+'</b>'+note(t.desc)+'</div>')+flex((locked?'':cost(s,t.cost))+controls,'spread wrap'))
    }).join('')
  }else if(p.tab===1){
    html+=head('兵种专精','提升该兵种全部单位')+TROOPS.map((t,i)=>s.stage>=t.gate?trainingCard(s,'trained',i,t.name,t.pic):row(t.pic,t.name,note('通关 '+W.stageTag(t.gate)+' 开放'))).join('')
  }else{
    html+=team(s)+head('阵型选择')+TACTICS.map(([name,pic,desc],i)=>row(pic,name,note(desc),btn('formation:'+i,s.formation===i?'已采用':'采用','sm blue',s.formation===i))).join('')+
      head('阵容预设','英雄、士兵、阵型、巨龙')+s.presets.map((a,i)=>box(flex('<b>预设 '+(i+1)+'</b>'+flex(btn('preset:save:'+i,'保存','sm')+btn('preset:load:'+i,'采用','sm blue',!a)),'spread')+note(a?a.team.map(j=>HEROES[j].name).join('、')+' · '+W.sum(a.army)+' 名士兵 · '+TACTICS[a.formation][0]:'可保留当前出战阵容'))).join('')
  }
  return {tabs:['训练','专精','布阵'],html,foot:p.tab===0?flex('<b class="grow">编制 '+n+' / '+cap+'</b>'+btn('tab:2','调整阵型','blue sm')+btn('fill','一键补兵','sm',n>=cap)) :''}
}
function heroes(s){
  return {wallet:['coin','food','ticket','star'],html:team(s,true)+note('点上方头像可下阵。通关 1-4 开放第三个位置。')+
    head('英雄名册',s.heroes.filter(Boolean).length+' / '+HEROES.length)+
    '<div class="hero-grid">'+HEROES.map(h=>{
      const i=h.id,lv=s.heroes[i],locked=!lv&&s.stage<h.gate
      return action('hero:'+i,'<em>'+(lv?'Lv.'+lv:locked?svg('lock',13)+' '+W.stageTag(h.gate):'可招募')+'</em>'+img('tale'+i,'hero-paint',h.name)+brackets(HERO_QUALITY[i])+'<u>'+rankGlyph(HERO_QUALITY[i])+QUALITY[HERO_QUALITY[i]][0]+'</u>'+
        '<div><b>'+h.name+'</b><small>'+(lv?h.role+' · '+s.stars[i]+' 星':res('ticket',h.cost))+'</small></div>'+
        (hpos(s,i)?'<i>'+svg('check',14)+'</i>':''),'hero-card rarity-'+HERO_QUALITY[i]+' '+roleColors[i]+(locked?' locked':'')+(hpos(s,i)?' selected':''))
    }).join('')+'</div>'+flex(btn('open:links','英雄羁绊','blue')+btn('open:dispatch','飞艇派遣','dark'),'actions')+head('招募令来源')+note('通关偶数关、精英关，完成日常和主线任务可获得。也可以直接在兑换铺选择。')+flex(full('open:shop:3','前往兑换铺','blue'),'actions')}
}
function portraitPage(s,h,lv){
  const i=h.id,grade=HERO_QUALITY[i],prev=(i+HEROES.length-1)%HEROES.length,next=(i+1)%HEROES.length
  return '<div class="party-scene rarity-'+grade+'">'+img('tale'+i,'hero-landscape')+img('tale'+i,'hero-tall')+
    brackets(grade)+'<div class="party-caption"><em>'+rankGlyph(grade)+QUALITY[grade][0]+'　'+h.role+'</em><small>'+h.title+'</small><b>'+h.name+'</b><span>'+(lv?'Lv.'+lv:'未招募')+'</span><strong>'+('★'.repeat(s.stars[i])||'')+'</strong></div>'+
    action('hero:'+prev,svg('left'),'hero-prev','前一位英雄')+action('hero:'+next,svg('right'),'hero-next','后一位英雄')+
    (s.settings.lowMotion?'':action('heroPlay:'+i,'演出','hero-film','观看'+h.name+'的登场演出'))+
    action('art:'+i,img(h.pic)+'<small>赏画</small>','hero-mini','欣赏'+h.name+'立绘')+'</div>'
}
function hero(s,p){
  const i=p.i,h=HEROES[i],lv=s.heroes[i],locked=!lv&&s.stage<h.gate,stats0=W.fighterStats({...W.lineup(s),heroes:s.heroes.map(v=>v||1)},'h',i)
  const f=W.upgradeInfo(s,'heroes',i),star=W.upgradeInfo(s,'stars',i)
  return {title:h.name,wallet:['coin','food','ticket','star'],html:
    portraitPage(s,h,lv)+
    stats(['生命',fmt(stats0.hp)],['攻击',fmt(stats0.atk)],['护甲',Math.round(stats0.armor*100)+'%'],['射程',stats0.range])+
    row(h.icon,h.skill+' '+pill(h.cd+' 秒','blue'),note(h.desc))+
    (lv?head('培养','等级上限 '+f.max)+box('<b>升级</b>'+note('每级基础生命和攻击 +19%')+(f.lv<f.max?cost(s,f.cost):note('升级王城提高上限'))+
      flex(btn('up:heroes:'+i,'升 1 级','',f.lv>=f.max)+btn('up:heroes:'+i+':10','最多升 10 级','blue',f.lv>=f.max),'actions'))+
      box('<b>升星 · '+s.stars[i]+'/10</b>'+note(star.desc)+(star.lv<10?cost(s,star.cost):'')+flex(btn('up:stars:'+i,'英雄升星','',star.lv>=10),'actions')):box(note(locked?'通关 '+W.stageTag(h.gate)+' 后可招募。':'消耗招募令直接获得该英雄。')+cost(s,{ticket:h.cost}))),
    foot:lv?full('line:'+i,hpos(s,i)?'下阵':s.team.length>=W.slots(s)?'替换上阵英雄':'加入队伍',hpos(s,i)?'dark':'green'):
      full(locked?'open:story':'hire:'+i,locked?'前往主线':'招募 '+h.name,'shine')}
}
function dragon(s,p){
  const i=p.tab,d=DRAGONS[i],lv=s.dragons[i],eligible=s.stage>=d.gate
  const q=[5,2,1][i],party=W.lineup(s)
  const stat=W.fighterStats({...party,dragons:party.dragons.map(v=>v||1)},'d',i)
  const epithet=['赤焰守望者','极光巡游者','花林引路人'][i]
  return {tabs:DRAGONS.map(x=>x.name),wallet:['coin','scale','gem'],html:
    '<div class="party-scene roost-scene rarity-'+q+'">'+img('drake'+i,'hero-landscape')+img('drake'+i,'hero-tall',d.name)+
    '<div class="party-caption"><em>'+d.element+'巨龙</em><small>'+epithet+'</small><b>'+d.name+'</b><span>'+(lv?'Lv.'+lv:eligible?'可唤醒':'沉睡中')+'</span></div>'+
    action('drakeArt:'+i,img(d.pic)+'<small>赏画</small>','hero-mini','欣赏'+d.name+'立绘')+'</div>'+
    stats([lv?'生命':'初始生命',fmt(stat.hp)],[lv?'攻击':'初始攻击',fmt(stat.atk)],['护甲',Math.round(stat.armor*100)+'%'],['射程',stat.range])+
    bondBar(s,i)+
    (eligible?trainingCard(s,'dragons',i,d.name,d.pic):box(note('通关 '+W.stageTag(d.gate)+' 开放唤醒。')))+
    chartLink(s)+head('收集龙鳞')+row('m15','首领讨伐',note('每日前三次可按伤害获取龙鳞。'),btn('open:raid','讨伐','sm'))+
    row('swords','主线战役',note('从第 5 关起，战役胜利掉落龙鳞。'),btn('open:story','出征','sm blue')),
    foot:btn('activeDragon:'+i,s.dragon===i?'已出战':'选择出战','wide',!lv||s.dragon===i)}
}
function story(s,p){
  const n=p.replay||s.stage+1,st=W.stageInfo(n),c=st.chapter,config=enemyConfig('story',n),[weather,desc]=WEATHER[weatherId('story',n)]
  const next=Object.entries(FEATURES).filter(([,a])=>a[0]>s.stage).sort(([,a],[,b])=>a[0]-b[0])[0]?.[1]
  const stageList=W.arr(20,i=>Math.floor((n-1)/20)*20+i+1)
  const boss=FOES[c.boss],first=n>s.stage
  return {wallet:['coin','food','gem','feather'],html:
    banner('journey','第 '+Math.ceil(n/20)+' 章 · '+c.name,'星环 '+st.round+'  ·  '+st.pos+' / 20')+
    note(c.story)+
    flex(btn('chapter:-1',svg('left',15),'sm dark',n<=20)+'<b>选择战场</b>'+btn('chapter:1',svg('right',15),'sm dark',stageList[19]>s.stage),'spread chapter-nav')+
    '<div class="stages">'+stageList.map(m=>action('stage:'+m,(m%5===0?img('m'+c.boss):'')+'<b>'+W.stageInfo(m).pos+'</b>'+(m<=s.stage?svg('check',11):''),(n===m?'active ':'')+(m<=s.stage?'done':''),'第 '+m+' 关',m>s.stage+1)).join('')+'</div>'+
    box(flex('<div class="grow"><b>'+st.tag+'　'+st.name+'</b> '+pill(st.boss?boss.name:weather,st.boss?'red':'blue')+note(desc)+'</div>'+img(st.boss?boss.pic:'m'+c.foes[0],'row-pic'))+
    '<div class="foe-squad">'+c.foes.map(i=>img('m'+i,'',FOES[i].name)).join('')+'<span>3 波 · '+W.sum(config.total)+' 敌军</span></div>')+
    head(first?'首胜战利品':'重战战利品',next&&first?W.stageTag(next[0])+' 开放'+next[1]:'')+loot({...W.prize(n,first,s.tech[3]),...(first?{windmark:n%5===0?3:1}:{}),...(first&&n%20===0?{edict:1}:{})})+
    head('出战阵容',TACTICS[s.formation][0])+team(s)+flex(btn('open:heroes','编排英雄','blue sm')+btn('open:army:2','调整阵型','blue sm'),'actions')+
    (W.unlocked(s,'patrol')?box(flex('<div class="grow">连续出征'+note('胜利后 4 秒继续，至多连战 10 场。')+'</div>'+switcher('toggle:chain',s.settings.chain))):'')+
    note('点击敌人集火，英雄会自动施法。战斗不消耗体力，失败不损失士兵。'),
    foot:flex(btn('open:sweep',img('feather')+' 扫荡','blue',!s.stage)+btn('fight:story:'+n,img('swords')+' '+(first?'出征 ':'重战 ')+st.tag,'big shine grow'))}
}
function adventure(s){
  const list=[['tower','crown','第 '+(s.tower+1)+' 层'],['arena','cup','阵容对抗'],['raid','m15','今日奖励 '+Math.max(0,3-s.today.raids)+'/3'],['travel','map',s.travel?'航行中 · 第 '+(s.travel.step+1)+' 站':'六站奇遇'],['rush','chest','今日奖励 '+Math.max(0,3-s.today.rush)+'/3'],['rift','cre6','本周 '+W.sum(s.rift.best)+' 星 · 星图']]
  return {title:'群岛航图',wallet:false,html:'<div class="chart-world">'+img('flightchart','chart-view')+
    list.map(([k,pic,sub],i)=>action('open:'+k,'<b>'+(broken(s,k)?svg('lock',11):'')+MODE_NAMES[k]+'</b><small>'+(broken(s,k)||sub)+'</small>','chart-stop stop-'+i+(broken(s,k)?' waiting':''),MODE_NAMES[k])).join('')+'</div>'+
    huntLink(s)+chartLink(s)+raceLink(s)+flex(btn('open:dispatch','派遣','blue sm')+btn('open:honors','成就','sm')+btn('open:vault','典藏','sm blue'),'actions')+head('领地事务')+'<div class="quick">'+nav('castle','王城','crown')+nav('forge','锻造','hammer')+nav('research','学院','book')+nav('dragon','巨龙','dragon')+'</div>'+
    head('战役档案')+row('book','战斗记录',note('查看最近 20 场战报'),btn('open:profile:1','查看','sm blue'))}
}
function challenge(s,key){
  const tower=key==='tower',raid=key==='raid'
  const score=tower?'第 '+(s.tower+1)+' 层':raid?'最高伤害 '+fmt(s.bestBoss):'最高击败 '+s.bestRush
  const pic=tower?'crown':raid?'m15':'chest'
  return {html:banner(tower?'haven':'legion',MODE_NAMES[key],score)+note(RULES[key])+
    box(flex(img(pic,'big-pic')+'<div class="grow"><b>'+(tower?'高塔守卫':raid?'深渊龙王':'矿车防线')+'</b>'+note(tower?'第 1、3 波结束后从三个祝福中挑选一个。':raid?'留意红圈，尽量用爆发技能抢在龙息前造成伤害。':'后方的矿车也有生命值，优先消灭冲向矿车的敌人。')+'</div>'))+
    head('挑战奖励',tower?'首胜领取':'今日剩余 '+Math.max(0,3-s.today[raid?'raids':'rush'])+' 次')+
    loot(tower?{star:s.tower+8,ore:12+s.tower*2,coin:650+270*(s.tower+1),gem:(s.tower+1)%5?50:180,book:3+Math.floor((s.tower+1)/3)}:raid?{scale:58,star:10,gem:100,coin:500+s.stage*120}:{coin:s.stage+10,food:s.stage+9,wood:s.stage+7})+
    note(tower?'每五层额外提升星珀奖励。':raid?'以上为最高档奖励。':'以上为每击败一只敌人的收益。成功护送另得 2 风羽。')+
    head('出战阵容')+team(s)+flex(btn('open:heroes','英雄','blue')+btn('open:army:2','变更阵型','blue'),'actions'),
    foot:full('fight:'+key,'开始挑战','big shine')}
}
function voyage(s){
  const t=s.travel
  return {html:banner('journey','云海远航','已返航 '+s.tripsDone+' 次')+note(RULES.travel)+
    (t?head('航路抉择','第 '+(t.step+1)+' / 6 站')+
      '<div class="route-map">'+W.arr(6,i=>'<span class="'+(i<=t.step?'lit':'')+'">'+(i<t.step?svg('check',16):i+1)+'</span>').join('')+'</div>'+
      routes(s).map((r,i)=>row(r.icon,r.label,note(r.desc)+(r.bless!=null?pill(BLESS[r.bless][0],'blue'):''),
        btn('route:'+i,['fight','boss'].includes(r.type)?'迎战':'选择','sm'))).join('')+
      head('本次航程的祝福')+(t.bless.map(i=>row(BLESS[i][1],BLESS[i][0],note(BLESS[i][2]))).join('')||note('尚未获得祝福。'))+
      note('中途回城会保留航程，可在冒险中继续。'):
      head('终点宝藏')+rewards({gem:120,book:9,star:14,ticket:2,coin:600*s.stage})+head('远征队伍')+team(s)),
    foot:t?full('open:army:2','调整出战阵容','blue'):full('embark','启航','big shine')}
}
function shop(s,p){
  const v=W.vip(s),tab=p.tab
  const headline=['王室特许','军团补给','星珀驿站','风铃兑换铺','到账记录'][tab]
  let html=banner('mailhouse',headline,'体验商会 · 无真实扣费')
  if(tab<3){
    html+=action('open:vip','<b>VIP '+v+'</b><div class="grow">'+bar(s.pay,PERKS[v+1]||s.pay,v===10?'已满级':s.pay+' / '+PERKS[v+1],'gold')+'</div>'+svg('right',16),'vip-bar')
    html+=PACKS.filter(k=>k.tab===tab).map(k=>{
      const state=W.packStatus(s,k)
      const sub=k.desc?note(k.desc):''
      return box(flex(img(PACK_PICS[k.id]||k.pic,'pack-pic')+'<div class="grow"><b>'+k.name+'</b> '+(k.tab===2&&!s.bundles[k.id]?pill('首次双倍','red'):k.once?pill('永久','blue'):k.daily?pill('每日','good'):'')+loot(W.packContents(s,k))+'</div>'+
       btn('buy:'+k.id,state||(k.price?'¥'+k.price+' 领取':'免费领取'),'sm '+(state?'':!k.price?'green':'shine'),!!state))+sub+
       (k.id==='fund'&&state?flex(btn('claim:fund','领取返还星珀','blue sm',s.fund>=Math.min(20,Math.floor(s.keep/2))),'actions'):'')+
       (k.id==='pass'&&state?flex(btn('open:pass','战令奖励','blue sm'),'actions'):''),'pack mailpack pack-'+k.id+(k.id==='first'&&!state?' featured':''))
    }).join('')
    html+=note('面额只用于体验 VIP 进度。所有商品内容固定，点击立即到账。','center')
  }else if(tab===3){
    html+=EXCHANGE.map(([title,k,n,cur,price],i)=>row(k,title+' × '+n,cost(s,{[cur]:price}),flex(btn('exchange:'+i+':1','兑换','sm')+btn('exchange:'+i+':5','×5','sm blue')))).join('')
  }else{
    html+=s.purchases.map(r=>{
      const k=PACKS.find(p=>p.id===r.id)
      return row(PACK_PICS[k.id]||k.pic,k.name+' '+pill('已到账','good'),loot(r.items)+note((r.hero?'米娅加入 · ':'')+stamp(r.at,true)+' · 体验领取'))
    }).join('')||note('尚无领取记录。领取商品后可查看最近 40 条记录。','center')
  }
  return {tabs:['特权','礼包','星珀','兑换','记录'],wallet:tab===3?['gem','seal','ticket','star']:['gem','coin','ticket','ore'],html}
}
function vipPanel(s){
  const v=W.vip(s)
  return {title:'领主特权',html:banner('mailhouse','VIP '+v,'军团属性与采集收益 +'+(v*4.5).toFixed(1)+'%')+
    note('体验商品每 1 元面额计 1 点。每级提升 4.5% 基础战力与采集产出。同服竞技采用统一属性。')+
    head('当前进度',s.pay+' 点')+
    PERKS.slice(1).map((n,i)=>row('crown','VIP '+(i+1)+' '+pill(n+' 点'),loot({ticket:2,ore:20,gem:100}),i<s.vipClaim?pill('已领'):i<v?pill('可领','good'):pill('未达成'))).join(''),
    foot:flex(btn('open:shop','商城','blue')+btn('claim:vip','一键领取','grow',v<=s.vipClaim))}
}
function pass(s){
  const t=W.trackLevel(s),vip=s.purchased.includes('pass')
  return {title:'远征战令',html:banner('legion','第 '+t+' 阶','战役胜利与任务均可增加战令进度。')+
    bar(s.glory%100,100,s.glory%100+' / 100','blue')+
    note('每 100 点升一阶，进度永久保留。开启进阶栏，可补领之前所有进阶奖励。')+
    head('战令路径',vip?'已开启进阶':'基础栏已开启')+
    W.arr(6,j=>Math.max(1,t-2)+j).map(i=>box(flex('<b>第 '+i+' 阶</b>'+pill(i<=t?'已达成':'未达成',i<=t?'good':''),'spread')+flex('<small>基础</small>'+loot({coin:650,ore:4})+(s.passFree>=i?svg('check',16):''))+flex('<small>进阶</small>'+loot({gem:75,ticket:1,star:4})+(s.passPaid>=i?svg('check',16):!vip?svg('lock',15):'')))).join(''),
    foot:flex((vip?'':btn('open:shop','开启进阶','blue'))+btn('claim:pass','一键领取','grow',s.passFree>=t&&(!vip||s.passPaid>=t)))}
}
function quests(s,p){
  const q=W.mission(s)
  const html=p.tab===0?banner('legion','主线任务','第 '+(s.mission+1)+' 个目标')+
    box('<b>'+q.name+'</b>'+bar(q.current,q.total,q.current+' / '+q.total)+loot(q.reward)+flex(btn(q.ready?'claim:mission':'guide',q.ready?'领取奖励':'立即前往','wide'),'actions'))+
    head('即将开放')+(Object.values(FEATURES).filter(f=>f[0]>s.stage).sort((a,b)=>a[0]-b[0]).map(([n,title,pic])=>row(pic,title,note('通关 '+W.stageTag(n)+' 开放'),pill('差 '+(n-s.stage)+' 关'))).join('')||note('所有核心玩法均已开放。')) :
    banner('journey','每日委托','北京时间零点刷新 · 完成四项领额外宝箱')+
    row('chest','活跃宝箱 '+s.today.claims.length+' / 4',loot({gem:120,ticket:2,book:4,windmark:2}),btn('claim:chest',s.today.chest?'已领取':'领取','sm',!W.chestReady(s)))+
    DAILIES.map(([name,k,t,go,r],i)=>{
      const done=s.today.claims.includes(i),ready=W.readyDaily(s,i)
      return row(FEATURES[go]?.[2]||'axe',name,note(Math.min(s.today[k]||0,t)+' / '+t)+loot(r),btn(ready?'claim:daily:'+i:'go:'+go,done?'已领':ready?'领取':'前往',ready?'sm':'sm blue',done))
    }).join('')
  return {tabs:['主线任务','每日委托'],html}
}
function event(s,p){
  const e=ensureEvent(s)
  let html=banner('journey',esc(e.name),dateString(e.start)+' 至 '+dateString(e.end-1))
  if(p.tab===0)html+=head('七日补给','累计签到 '+s.loginDays+' 天')+
    note('按实际签到天数领取，漏签不重置。每七天重新开始一轮。')+
    LOGIN.map((items,i)=>{
      const day=(s.loginDays-(s.today.login?1:0))%7
      const done=i<day||i===day&&s.today.login,open=i===day&&!done
      return row(i===6?'chest':'gift','第 '+(i+1)+' 天',loot(items),btn('claim:login',done?'已领':open?'签到':'待领','sm',!open))
    }).join('')
  else if(p.tab===1)html+=head('本期挑战','当前 '+s.event.score)+note(esc(e.detail))+
    milestones.map((t,i)=>{
      const done=s.event.claims.includes(i)
      return box('<b>'+targets[e.key]+' '+t*e.goal+' 次</b>'+bar(s.event.score,e.goal*t,Math.min(e.goal*t,s.event.score)+' / '+e.goal*t)+
       flex(loot(festivalPrize(s,e,i))+btn('festival:'+i,done?'已领':'领取','sm',done||s.event.score<e.goal*t),'spread'))
    }).join('')+note('完成第三档获得当期纪念章。已收集 '+s.badges.length+' 枚。')
  else html+=head('活动日历','内容规划 · 以上线为准')+calendar.filter(c=>c.start>=e.start).map(c=>row(c.pic,esc(c.name),note(c.date+' · '+esc(c.detail)))).join('')
  return {title:'浮岛庆典',tabs:['每日签到','限时活动','后续预告'],html}
}
function bag(s,p){
  const info=['战役、辉泉','农场、战役','伐木、农场','签到、通关','锻造装备','培养巨龙','竞技兑换','学院研究','扫荡战役','英雄升星','定向招募','军团研习']
  let html=''
  if(p.tab===0)html+=head('物资仓库','库存自动入库')+'<div class="bag-grid">'+Object.entries(ITEMS).map(([k,name],i)=>action('resource:'+k,img(k)+'<b>'+name+'</b><strong>'+fmt(s.bag[k])+'</strong><small>'+QUALITY[ITEM_QUALITY[k]][0]+' · '+info[i]+'</small>','box bag-item rarity-'+ITEM_QUALITY[k])).join('')+'</div>'+
    head('典藏凭证','只在冒险中获得')+flex(['windmark','edict'].map((k,i)=>action('open:vault:'+i,img(k)+'<span><b>'+['风印','天穹敕印'][i]+'</b><small>'+fmt(i?s.chronicle.edicts:s.chronicle.marks)+' 枚</small></span>','wallet-mark rarity-'+ITEM_QUALITY[k])).join(''))+
    flex(full('open:shop:3','兑换物资','blue'),'actions')
  else html+=head('魔物图鉴',s.codex.filter(Boolean).length+' / 16')+FOES.map((f,i)=>{
    const done=s.questClaim.includes(i)
    return row(f.pic,s.codex[i]?f.name:'未发现',note(s.codex[i]?'累计击败 '+fmt(s.codex[i]):'通过战役或冒险发现'),btn('claim:codex:'+i,done?'已领':res('gem',30),'sm',done||!s.codex[i]),s.codex[i]?'':'silhouette')
  }).join('')
  return {tabs:['物资','图鉴'],html,wallet:false}
}
function profile(s,p){
  const l=W.level(s)
  const html=p.tab===2?gallery(s):p.tab===0?
    box(flex(portrait(s.avatar,'big-portrait')+'<div class="grow"><b>'+esc(s.name)+'</b> '+pill('Lv.'+l,'blue')+bar(s.xp-W.xpAt(l),W.xpAt(l+1)-W.xpAt(l),'经验 '+fmt(s.xp-W.xpAt(l))+' / '+fmt(W.xpAt(l+1)-W.xpAt(l)))+'</div>'+btn('rename',svg('edit',16),'sm blue')))+
      stats(['战力',fmt(W.force(s))],['已通关',s.stage],['击败',fmt(s.stats.kills||0)])+
      flex(btn('tab:2',img('cre7')+' 前线风景','blue grow')+(collectionTitle(s)?pill(collectionTitle(s),'good'):btn('open:vault:2','典藏名衔','dark grow')),'actions')+
      head('更换头像')+flex(HEROES.filter(h=>s.heroes[h.id]).map(h=>action('avatar:'+h.id,portrait(h.id),'',h.name)).join(''),'wrap')+
      head('个人记录')+row('crown','最高塔层',note(s.tower+' 层'))+row('map','完成远航',note(s.tripsDone+' 次'))+row('cup','竞技记录',note(s.arena.wins+' 胜 · '+s.arena.defeats+' 负'))+
      flex(btn('open:settings','游戏设置','blue')+btn('open:vip','VIP '+W.vip(s)+' 特权'),'actions'):
    head('最近战斗','保留 20 条')+(s.records.map(r=>row(FEATURES[r.mode]?.[2]||'swords',MODE_NAMES[r.mode]+' '+(r.mode==='story'?W.stageTag(r.n):r.mode==='tower'?'第 '+r.n+' 层':''),note(stamp(r.at,true)+' · '+r.time+' 秒<br>击败 '+r.kills+' · 伤害 '+fmt(r.dmg)),pill(r.win?'胜利':'结束',r.win?'good':''))).join('')||note('暂无战报，出征后可在这里回顾战绩。'))
  return {title:'领主档案',tabs:['个人资料','战斗记录','风景'],wallet:false,html}
}
function settings(s){
  const range=(k,title)=>box(flex('<b>'+title+'</b><input type="range" aria-label="'+title+'" data-range="'+k+'" min="0" max="100" value="'+Math.round(s.settings[k]*100)+'"><small id="vol-'+k+'">'+Math.round(s.settings[k]*100)+'%</small>','spread'))
  return {title:'游戏设置',wallet:false,html:head('声音与画面')+
    box(flex('全部静音'+switcher('toggle:muted',s.settings.muted),'spread'))+range('music','背景音乐')+range('sound','游戏音效')+
    box(flex('减弱动效'+switcher('toggle:lowMotion',s.settings.lowMotion),'spread'))+
    box(flex('自动施放战斗技能'+switcher('toggle:autoSkill',s.settings.autoSkill),'spread'))+
    (device?head('局域网同服')+box(flex('<div class="grow"><b>'+esc(address()||'单机游玩')+'</b>'+note('联机身份按地址分别保存。')+'</div>'+btn('lan','设置地址','blue sm'))):'')+
    head('进度管理')+note(device?'本机自动保存。卸载、清理应用数据或更换手机前，请先导出存档。':'本机自动保存。更换浏览器、设备或运行地址前，建议先导出备份。联机身份独立保存在当前浏览器。')+
    flex(btn('export','导出存档','blue')+btn('import','读取存档','dark'),'actions')+
    '<input hidden id="save-file" type="file" accept=".json,application/json">'+
    (device?head('体验存档')+note('读取会替换当前进度，请先导出自己的存档。')+
      flex(btn('trial:42','42 关 · 三龙','blue')+btn('trial:180','180 关 · 军印','dark'),'actions'):'')+
    head('关于龙翼浮岛')+note('小小战争 · v1.1.0　体验服<br>全部商品均为模拟领取，无真实支付。任务和活动以北京时间为准。')+
    flex(btn('open:help','玩法手册','blue')+btn('open:profile','领主档案'),'actions')}
}
export function makePanel(s,p){
  const k=p.key
  if(k==='castle')return castle(s)
  if(k==='heroes')return heroes(s)
  if(k==='hero')return hero(s,p)
  if(k==='army')return army(s,p)
  if(k==='dragon')return dragon(s,p)
  if(k==='story')return story(s,p)
  if(k==='adventure')return adventure(s)
  if(k==='rift')return riftPanel(s,p)
  if(k==='sky')return skyPanel(s,p)
  if(k==='race')return racePanel(s,p)
  if(k==='hunt')return huntPanel(s,p)
  if(k==='travel')return voyage(s)
  if(['raid','tower','rush'].includes(k))return challenge(s,k)
  if(k==='shop')return shop(s,p)
  if(k==='tasks')return quests(s,p)
  if(k==='event')return event(s,p)
  if(k==='bag')return bag(s,p)
  if(k==='profile')return profile(s,p)
  if(k==='pass')return pass(s)
  if(k==='vip')return vipPanel(s)
  if(k==='settings')return settings(s)
  if(k==='forge'||k==='research'){
    const forge=k==='forge'
    return {wallet:['coin',forge?'ore':'book','gem'],html:banner('haven',forge?'王家铁匠铺':'星辉学院',forge?'全军共用装备，换阵后仍生效。':'研究技术，永久强化王国。')+
      (forge?GEAR:TECH).map(([name,pic],i)=>trainingCard(s,forge?'gear':'tech',i,name,pic)).join('')+
      note(forge?'精铁可从主线、扫荡和无尽之塔获取。攻速与技能增益逐级趋缓。':'战术书可从高塔、主线后段和远航终点获取。'),foot:full('open:adventure','前往冒险','blue')}
  }
  if(k==='auto')return {title:'采集管家',html:banner('haven','铜豆管家','醒着或离线，物资都会自动入库。')+box(flex(img('auto','big-pic')+'<div><b>每秒产出</b>'+loot(W.rate(s))+'</div>'))+
    note('自动采集最多累计 12 小时。等级、王城和生产建筑升级均会增加收益。手动点击可额外获得资源。')+
    head('手动采集')+['plain','farm','mine','wood'].map((a,i)=>row(['axe','food','coin','wood'][i],['点击空地','风车农场','辉泉','林场'][i],loot(W.harvestYield(s,a)),btn('quick:'+a,'采集','sm green'))).join(''),
    foot:s.purchased.includes('auto')?full('toggle:auto',s.auto?'暂停自动采集':'启动自动采集',s.auto?'dark':'green'):full('open:shop','前往商城解锁')}
  if(k==='sweep')return {title:'快速扫荡',wallet:['feather','gem'],html:banner('legion','扫荡 '+W.stageTag(s.stage),'选择最近通过的关卡，立即获得重战物资。')+rewards(W.prize(s.stage,false,s.tech[3]))+note('每次消耗 1 风羽，不推进关卡。可通过领主升级、战役和兑换铺获得更多风羽。')+flex(btn('sweep:1','扫荡 1 次','',s.bag.feather<1)+btn('sweep:5','扫荡 5 次','blue',s.bag.feather<5),'actions')+flex(btn('open:shop:3','兑换风羽','dark sm'),'actions')}
  if(k==='help')return {title:'玩法手册',html:banner('journey','欢迎来到龙翼浮岛','点击建筑或图标即可进入对应功能。')+[
    ['axe','从资源开始','点击前线或采集锻造获得三种资源，领地内可点农场、辉泉或伐木。每 5 次采集锻造一次。'],
    ['helm','选择核心英雄','初始就有 1 枚招募令。点击英雄选择游侠，再通过主线获得新角色。先培养上阵英雄。'],
    ['shield','兵种配合','盾卫护住后排，射手优先对空。面对重甲用弩手，骑兵可直取后排。编制不足时，遣返可取回资源。'],
    ['swords','出征与技能','点敌人集火并追加伤害。点底部技能手动施放，怒气满后可发动天罚。自动施法可随时切换。'],
    ['map','日常成长','领取签到和每日宝箱，挑战高塔收集星砂，讨伐龙王收集龙鳞。每隔 20 关进入新章。'],
    ['pass','并肩作战','通关 1-6 解锁竞技，1-7 解锁公会。联机版可与同服玩家共建、切磋。']
  ].map(([pic,title,t])=>row(pic,title,note(t))).join('')}
}
