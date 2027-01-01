import {systemQuiet} from './quiet.js'
import {dragon} from './dragons/nest.js'
import {castle,forge,research} from './court/panel.js'
import {bag} from './harbor/places.js'
import {watchPanel,watchLink} from './watch/panel.js'
import {rampartLink,rampartPanel} from './rampart/panel.js'
import {army} from './muster/panel.js'
import {heroes,hero} from './heroes/panel.js'
import {story} from './campaign/panel.js'
import {furnacePanel,millPanel} from './harbor/panel.js'
import {voyagePanel} from './voyage/panel.js'
import {device,address,fixedOrigin} from './handset.js'
import {huntLink,huntPanel} from './hunt/panel.js'
import {raceLink,racePanel} from './race/panel.js'
import {skyPanel,chartLink} from './sky/panel.js'
import {bondBar} from './bond-panel.js'
import {rankGlyph,brackets,jewelTrail} from './rank-art.js'
import {riftPanel} from './rift-panel.js'
import {gallery,collectionTitle} from './collection.js'
import {QUALITY} from './chronicle.js'
import * as W from './world.js'
import {ITEM_QUALITY,HERO_QUALITY,PACK_PICS,ITEMS,FEATURES,TROOPS,HEROES,DRAGONS,TACTICS,GEAR,TECH,DAILIES,PACKS,LOGIN,EXCHANGE,PERKS,FOES} from './content.js'
import {MODE_NAMES} from './modes.js'
import {challenge} from './harbor/operations.js'
import {quests,event} from './harbor/commissions.js'
import {img,detailImg,esc,svg,action,btn,bar,box,flex,head,row,pill,loot,note,cost,res,rewards,dot,banner,portrait,roleColors,switcher,fmt,stamp,num,lockedText} from './ui.js'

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
function adventure(s){
  const list=[['tower','crown','第 '+(s.tower+1)+' 层'],['arena','cup','阵容对抗'],['raid','m15','今日奖励 '+Math.max(0,3-s.today.raids)+'/3'],['travel','map',s.travel?'航行中 · 第 '+(s.travel.step+1)+' 站':'分岔航路'],['rush','chest','今日奖励 '+Math.max(0,3-s.today.rush)+'/3'],['rift','cre6','本周 '+W.sum(s.rift.best)+' 星 · 星图']]
  return {title:'群岛航图',wallet:false,html:'<div class="chart-world">'+img('flightchart','chart-view')+
    list.map(([k,pic,sub],i)=>action('open:'+k,'<b>'+(broken(s,k)?svg('lock',11):'')+MODE_NAMES[k]+'</b><small>'+(broken(s,k)||sub)+'</small>','chart-stop stop-'+i+(broken(s,k)?' waiting':''),MODE_NAMES[k])).join('')+'</div>'+
    rampartLink(s)+watchLink(s)+huntLink(s)+chartLink(s)+raceLink(s)+flex(btn('open:dispatch','派遣','blue sm')+btn('open:honors','成就','sm')+btn('open:vault','典藏','sm blue'),'actions')+head('领地事务')+'<div class="quick">'+nav('castle','王城','crown')+nav('forge','锻造','hammer')+nav('research','学院','book')+nav('dragon','巨龙','dragon')+'</div>'+
    head('战役档案')+row('book','战斗记录',note('查看最近 20 场战报'),btn('open:profile:1','查看','sm blue'))}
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
      return box(flex(detailImg(PACK_PICS[k.id]||k.pic,'pack-pic','pack:'+k.id)+'<div class="grow"><b>'+k.name+'</b> '+(k.tab===2&&!s.bundles[k.id]?pill('首次双倍','red'):k.once?pill('永久','blue'):k.daily?pill('每日','good'):'')+loot(W.packContents(s,k))+'</div>'+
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
    flex(btn('open:auto','连战与连锻设置','wide blue'),'actions')+head('当前进度',s.pay+' 点')+
    PERKS.slice(1).map((n,i)=>row('crown','VIP '+(i+1)+' '+pill(n+' 点'),loot({ticket:2,ore:20,gem:100})+note(['10 场连战 · 10 次连锻','连战上限 20 场','连锻上限 30 次','连战上限 30 场','连锻上限 50 次','连战上限 50 场'][i]||'军团基础与采集收益再加 4.5%'),i<s.vipClaim?pill('已领'):i<v?pill('可领','good'):pill('未达成'))).join(''),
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
    box(flex('减弱动效'+switcher('toggle:lowMotion',s.settings.lowMotion),'spread')+(systemQuiet()?note('系统已开启减少动态效果。在系统中关闭后，游戏会按这里的设置播放。'):''))+
    box(flex('自动施放战斗技能'+switcher('toggle:autoSkill',s.settings.autoSkill),'spread'))+
    (device&&!fixedOrigin?head('开发调试')+box(flex('<div class="grow"><b>'+esc(address()||'离线试玩')+'</b>'+note('仅供测试服使用，身份按地址分别保存。')+'</div>'+btn('lan','设置地址','blue sm'))):'')+
    head('进度管理')+note(device?'本机自动保存。卸载、清理应用数据或更换手机前，请先导出存档。':'本机自动保存。更换浏览器、设备或运行地址前，建议先导出备份。联机身份独立保存在当前浏览器。')+
    flex(btn('export','导出存档','blue')+btn('import','读取存档','dark'),'actions')+
    '<input hidden id="save-file" type="file" accept=".json,application/json">'+
    (device?head('体验存档')+note('读取会替换当前进度，请先导出自己的存档。')+
      flex(btn('trial:42','42 关 · 三龙','blue')+btn('trial:180','180 关 · 军印','dark'),'actions'):'')+
    head('关于龙翼浮岛')+note('小小战争 · v1.4.0　体验服<br>全部商品均为模拟领取，无真实支付。任务和活动以北京时间为准。')+
    flex(btn('open:help','玩法手册','blue')+btn('open:profile','领主档案'),'actions')}
}
export function makePanel(s,p){
  const k=p.key
  if(k==='castle')return castle(s,p)
  if(k==='heroes')return heroes(s)
  if(k==='hero')return hero(s,p)
  if(k==='army')return army(s,p)
  if(k==='dragon')return dragon(s,p)
  if(k==='story')return story(s,p)
  if(k==='adventure')return adventure(s)
  if(k==='rift')return riftPanel(s,p)
  if(k==='sky')return skyPanel(s,p)
  if(k==='race')return racePanel(s,p)
  if(k==='watch')return watchPanel(s,p)
  if(k==='rampart')return rampartPanel(s,p)
  if(k==='hunt')return huntPanel(s,p)
  if(k==='travel')return voyagePanel(s,p)
  if(['raid','tower','rush'].includes(k))return challenge(s,k,team(s))
  if(k==='shop')return shop(s,p)
  if(k==='tasks')return quests(s,p)
  if(k==='event')return event(s,p)
  if(k==='bag')return bag(s,p)
  if(k==='profile')return profile(s,p)
  if(k==='pass')return pass(s)
  if(k==='vip')return vipPanel(s)
  if(k==='settings')return settings(s)
  if(k==='forge')return forge(s,p)
  if(k==='research')return research(s,p)
  if(k==='auto')return millPanel(s)
  if(k==='furnace')return furnacePanel(s)
  if(k==='sweep')return {title:'快速扫荡',wallet:['feather','gem'],html:banner('legion','扫荡 '+W.stageTag(s.stage),'选择最近通过的关卡，立即获得重战物资。')+rewards(W.prize(s.stage,false,s.tech[3]))+note('每次消耗 1 风羽，不推进关卡。可通过领主升级、战役和兑换铺获得更多风羽。')+flex(btn('sweep:1','扫荡 1 次','',s.bag.feather<1)+btn('sweep:5','扫荡 5 次','blue',s.bag.feather<5),'actions')+flex(btn('open:shop:3','兑换风羽','dark sm'),'actions')}
  if(k==='help')return {title:'玩法手册',html:banner('journey','欢迎来到龙翼浮岛','点击建筑或图标即可进入对应功能。')+[
    ['axe','从资源开始','点击前线或采集锻造获得三种资源，领地内可点农场、辉泉或伐木。每次消耗 1 炉火，每 5 次锻造一次。点击炉火查看恢复和补给。'],
    ['helm','选择核心英雄','初始就有 1 枚招募令。点击英雄选择游侠，再通过主线获得新角色。先培养上阵英雄。'],
    ['shield','兵种配合','盾卫护住后排，射手优先对空。面对重甲用弩手，骑兵可直取后排。编制不足时，遣返可取回资源。'],
    ['swords','出征与技能','点敌人集火并追加伤害。点底部技能手动施放，怒气满后可发动天罚。自动施法可随时切换。'],
    ['map','日常成长','领取签到和每日宝箱，挑战高塔收集星砂，讨伐龙王收集龙鳞。每隔 20 关进入新章。'],
    ['pass','并肩作战','通关 1-6 解锁竞技，1-7 解锁公会。联机版可与同服玩家共建、切磋。']
  ].map(([pic,title,t])=>row(pic,title,note(t))).join('')}
}
