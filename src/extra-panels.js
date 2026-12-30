import {activeSeal,WAR_ART} from './war-art.js'
import {plateFile} from './folio.js'
import {rankGlyph,brackets,jewelTrail} from './rank-art.js'
import {galleryGoal} from './collection.js'
import * as C from './chronicle.js'
import * as W from './world.js'
import {FEATURES,HEROES,ITEMS} from './content.js'
import {img,detailImg,esc,svg,action,btn,bar,box,flex,head,row,pill,loot,note,cost,res,rewards,dot,banner,portrait,roleColors,switcher,fmt,stamp,num,lockedText,asset} from './ui.js'
import {forgeMeter} from './frontier.js'
export const extraKeys=['kit','realm','vault','links','honors','dispatch','legacy','menu']
const entry=(s,k,label,icon,extra='')=>{
  const [n,title,pic]=FEATURES[k]||[0,label,icon]
  const markers={army:'regiment',heroes:'visor',shop:'mailship',tasks:'scroll',event:'parcel',chat:'finch',vault:'journal',castle:'mill',kit:'mallet',bag:'satchel',guild:'ensign',honors:'badgepass',arena:'cup',auto:'gizmo',dispatch:'mailship',story:'dial'}
  return action('open:'+k,img(markers[k]||icon||pic)+'<b>'+(label||title)+'</b>'+(n>s.stage?'<small>'+svg('lock',11)+W.stageTag(n)+'</small>':extra),'page-entry')
}
const grid=(s,keys)=>'<div class="menu-grid">'+keys.map(k=>Array.isArray(k)?entry(s,...k):entry(s,k)).join('')+'</div>'
const colored=(quality,content)=>'<span class="quality-tag rarity-'+quality+'">'+content+'</span>'
const percent=v=>(v*100).toFixed(1)+'%'
function menu(s){
  return {wallet:false,title:'旅途手册',html:banner('journey',esc(s.name),'领主 '+W.level(s)+' 级　·　战力 '+fmt(W.force(s)))+
    '<div class="handbook-leads">'+[['pilot','guidebook','启航志','灯树与航海日志'],['museum','cre7','收藏馆','观星与佩戴'],['furnace','firepot','炉火','恢复与添火']].map(([key,icon,name,hint])=>action('open:'+key,img(icon)+'<b>'+name+'</b><small>'+hint+'</small>','book-lead')).join('')+'</div>'+
    head('领主日程')+grid(s,['tasks','event',['pass','战令','pass'],'honors',['chat','频道','ticket'],'shop',['vip','特权','crown'],'vault'])+
    head('战斗与社交')+grid(s,['story','tower','travel','rush','raid','arena','guild','dispatch','rift','sky','hunt','race'])+
    head('发展与培养')+grid(s,['army','heroes','kit','links','castle','dragon','research','forge','bag','legacy',['auto','采集管家','auto'],['profile','档案','book']]),
    foot:flex(btn('open:settings',svg('settings',16)+' 设置与存档','blue grow')+btn('open:help','玩法手册','dark grow'))}
}
function realm(s){
  const map=[['castle','王城',50,33],['army','兵营',22,51],['dragon','龙巢',79,51],['farm','农场',22,69],['mine','辉泉',80,69]]
  return {title:'风铃领地',wallet:['firepot','coin','food','wood'],html:
    '<div class="territory">'+img('town')+map.map(([k,title,x,y])=>'<div style="left:'+x+'%;top:'+y+'%">'+action(['mine','farm'].includes(k)?'quick:'+k:'open:'+k,title+(k==='castle'?' Lv.'+s.keep:'')+(W.unlocked(s,k)?'':svg('lock',12)),'sign')+'</div>').join('')+'</div>'+
    grid(s,['castle','forge','research','dispatch','dragon','links','legacy',['auto','采集管家','auto']]),
    foot:flex(btn('quick:wood',img('wood')+' 伐木 · 1 炉火','grow blue')+btn('open:castle','领地建设','grow'))}
}
function armoryAlbum(s){
  const c=s.chronicle,sets=C.armorGroups(c),active=activeSeal(c)
  const totals=C.SET_EFFECTS.map(([need,name,pct])=>name+' +'+(sets.filter(x=>x.count>=need).length*pct*100).toFixed(1)+'%')
  return '<section class="forge-title">'+img(C.armorArt(sets.filter(t=>t.count===6).length,6))+'<div><small>套装总加成 · 自动生效</small><b>军团共鸣</b><p>'+totals.join('　')+'</p></div></section>'+
    flex('<b>军印 · '+(active?WAR_ART[active].name:'集齐六件解锁')+'</b>'+btn('seal:0',c.seal?'恢复自动':'自动升阶','sm blue',!c.seal),'spread seal-head')+
    note('属性加成逐阶累积。军印只选一枚，在个人冒险中自动施放。优先响应集火，招式以全军最高攻击为准。')+
    sets.map(({rank,level,name,count})=>{
      const seal=WAR_ART[rank],current=active===rank,pinned=c.seal===rank
      const slots=c.armor.map((v,i)=>action('armorpiece:'+i,img(C.armorArt(rank,i))+'<b>'+C.SLOTS[i][0]+'</b>'+(v>=level?'<i>'+svg('check',11)+'</i>':''),'set-piece'+(v>=level?' done':''),C.slotTitle(s,i,rank)+' · '+(v>=level?'已达成':'前往强化'))).join('')
      return '<section class="armor-family rarity-'+rank+'">'+flex(img(C.armorArt(rank,6))+'<div class="grow"><strong>'+name+'　'+C.QUALITY[rank][0]+'</strong><small>每件达到 Lv.'+level+'</small></div><span class="set-count">'+count+' / 6 件</span>'+btn('regalia:'+rank+':0','预览','sm blue'))+
        '<div class="set-pieces">'+slots+'</div><div class="set-breaks">'+C.SET_EFFECTS.map(([n,attr,gain])=>'<span class="'+(count>=n?'active':'')+'">'+n+' 件 · '+attr+' +'+Number((gain*100).toFixed(1))+'%</span>').join('')+'</div>'+
        '<div class="seal-info'+(current?' active':'')+'">'+img(C.armorArt(rank,7))+'<b>'+seal.name+' · '+seal.cd+' 秒</b>'+
        (count<6?'<small>还差 '+(6-count)+' 件</small>':btn('seal:'+rank,pinned?'已固定':current?'自动 · 固定':'使用','sm'+(current?'':' blue'),pinned))+
        '<p>'+seal.tip+'</p></div></section>'
    }).join('')
}
function kit(s,p){
  const c=s.chronicle,a=c.armor,atts=C.crestSlots(s)
  const next=C.nextForge(s)
  const first='<div class="forge-title">'+img(C.armorArt(C.rankOf(a[p.i]),p.i))+'<div><small>星铸台　Lv.'+c.anvil+'</small><b>军团武装</b><p>每 5 次采集铸造一件装备，自动替换。</p></div></div>'
  const body=p.tab===2?armoryAlbum(s):p.tab===0?first+head('六件套 · '+c.crafted+' 次铸造','等级上限 '+C.armorCap(s))+
    '<div class="gear-book">'+C.SLOTS.map(([,,attribute],i)=>{
      const r=C.rankOf(a[i])
      return action('choice:'+i,'<div class="equip-tile rarity-'+r+'">'+img(C.armorArt(r,i))+(r?rankGlyph(r):'')+jewelTrail(r)+'<b>Lv.'+a[i]+'</b></div><div><b>'+C.slotTitle(s,i)+'</b>'+note(C.QUALITY[r][0]+' · '+attribute)+'</div>','equipment '+(p.i===i?'on':''))
    }).join('')+'</div>'+
    box(flex(colored(C.rankOf(a[p.i]),C.QUALITY[C.rankOf(a[p.i])][0])+'<b>'+C.slotTitle(s,p.i)+'</b>'+action('peek:armor:'+p.i,svg('info',17),'item-open','装备属性与来源')+'<span class="grow"></span>Lv.'+a[p.i])+
      note('强化该部位可提升'+C.SLOTS[p.i][2]+'，品质随等级进阶。')+
      (C.rankOf(a[p.i])<6?note('下一品质 · '+C.QUALITY[C.rankOf(a[p.i])+1][0]+'　Lv.'+C.SKY_TARGETS[C.rankOf(a[p.i])+1]):note('已达最高品质。'))+
      flex(cost(s,{ore:4+Math.floor(a[p.i]/3)})+btn('temper:'+p.i,'定向强化','sm',a[p.i]>=C.armorCap(s)),'spread'))+
    head('铸造与研究')+box('<b>星铸台 Lv.'+c.anvil+'</b>'+note('每级提升装备上限 2 级，每 6 级增加自动锻造的强化量。')+flex(cost(s,C.anvilCost(s))+btn('anvil',c.anvil>=C.anvilMax(s)?'升级王城':'升级','sm blue'),'spread'))+
    note('每次主线首胜额外推进一次锻造。超出等级上限的装备转为 1 精铁。'):
    banner('legion','军团研习','消耗灵髓，为全军积累永久增益。')+
    row('elixir','研习等级 '+c.mastery,note('每级增加 2.2% 全军基础攻击与生命。')+cost(s,{elixir:C.elixirCost(s)}),btn('study','研习','sm'))+
    head('当前增益','星铸、研习、联结、典藏与星脉')+
    Object.entries(atts).map(([k,n])=>box(flex(k+'<b class="good">+'+percent(n)+'</b>','spread'))).join('')+
    head('灵髓来源')+note('每击败 8 组前线敌军可获得 1 灵髓，精英首胜也会掉落。兑换铺可以按需补充。')+
    flex(btn('open:shop:3','兑换铺','blue')+btn('open:legacy','星脉专精'),'actions')
  return {title:'星铸工坊',wallet:['coin','wood','ore','elixir'],tabs:['武装','军团研习','套装图鉴'],html:body,foot:flex(btn('open:furnace',img('firepot')+'<span data-bag="firepot">'+fmt(s.bag.firepot)+'</span>','blue')+btn('quick:plain',img(next.pic)+'采集 '+c.progress+'/5　'+(next.promote?'升阶 ':next.recycle?'回收 ':'下一件 ')+next.title,'grow'))}
}
export function crestCard(i,unseen=false,count=0){
  const q=C.grade(i)
  return '<div class="relic-card rarity-'+q+' sky-plate'+(i<8?' wind-plate':'')+(unseen?' unseen':'')+'">'+img(plateFile(i),'',C.SIGILS[i][0])+brackets(q)+jewelTrail(q)+'<b>'+C.SIGILS[i][0]+'</b><small>'+rankGlyph(q)+C.QUALITY[q][0]+(count?'　'+count+' 阶':'')+'</small></div>'
}
function vault(s,p){
  const c=s.chronicle,t=p.tab
  const museum=action('open:museum',img('cre7')+'<b>星轨收藏馆</b><span>已入馆 '+c.sigils.filter(Boolean).length+' / 14</span>'+svg('right',18),'ms-entry')
  if(t<=1){
    const tier=t===1,token=tier?'edict':'windmark',name=tier?'天穹敕印':'风印',n=tier?c.edicts:c.marks
    const {ids:pool,complete,left:ids,held}=C.album(c,tier)
    const max=pool.length,upcoming=C.upcoming(c,t,tier?1:5)
    const val=tier?'天穹秘藏':'风语珍阁'
    return {title:'星穹典藏',wallet:false,tabs:['风语','天穹','图鉴','来源'],html:
      '<section class="reliquary '+(tier?'royal':'')+'">'+img(tier?'vault':'frontier','relic-back')+
      '<div class="sky-copy"><small>'+name+'　'+img(token)+' '+n+'</small><h1>'+val+'</h1><p>第 '+(complete+1)+' 册 · 已收藏 '+held+' / '+max+' 件</p></div>'+
      '<div class="crest-halo">'+detailImg(token)+'</div><div class="gallery">'+pool.map(i=>action('inspect:'+i,img('cre'+i)+jewelTrail(C.grade(i))+(c.sigils[i]?'<i>'+c.sigils[i]+'</i>':''),'mini-crest rarity-'+C.grade(i)+(ids.includes(i)?'':' stowed'),C.SIGILS[i][0])).join('')+'</div></section>'+
      museum+head('本册余下 '+ids.length+' 件',name+' × '+n)+
      '<div class="page-plan"><b>下一页 · '+C.SIGILS[upcoming[0]][0]+'</b>'+
        (tier?'':note('五页依次收录　'+upcoming.map(i=>C.SIGILS[i][0]).join('、')))+
        note('每枚印收录一页，按图鉴顺序补齐本册，满册后从第一页升阶。')+'</div>'+
      note(tier?'天穹敕印来自大章节首通、指定庆典、同服排位、高塔和星门里程碑。':'风印来自主线首胜、每日活跃宝箱和庆典。')+
      note('纪念印只通过游玩获得，无法购买或交易。')+galleryGoal(c,t),
      foot:n>0?flex(btn('reveal:'+t+':1',img(token)+' 1　收录一页','grow')+(tier?'':btn('reveal:0:5','收录五页','blue',n<5))):flex(btn('tab:3','查看来源','dark grow')+btn('open:story','前往战役','grow'))}
  }
  if(t===2){
    return {title:'典藏图鉴',wallet:false,tabs:['风语','天穹','图鉴','来源'],html:museum+head('已装备 '+c.worn.length+' / '+C.socketCount(s),'第 12、40 关各加 1 格')+
      [1,0].map(tier=>head(tier?'天穹秘藏':'风语珍阁',C.album(c,tier).complete+' 册集齐')+'<div class="relic-grid">'+C.album(c,tier).ids.map(i=>action('inspect:'+i,crestCard(i,!c.sigils[i],c.sigils[i])+(c.worn.includes(i)?'<em>装备中</em>':''),'crest-choice')).join('')+'</div>').join('')+
      head('最近获得')+(c.reads.length?flex(c.reads.slice(0,18).map(i=>detailImg('cre'+i)).join(''),'wrap'):note('通关 1-1 获得第一枚风印。'))}
  }
  return {title:'典藏之路',wallet:false,tabs:['风语','天穹','图鉴','来源'],html:banner('journey','群岛纪念印','印记绑定存档，只通过游玩获得。')+
    head('天穹敕印',c.edicts+' 枚')+row('edict','大章节首通',note('每 20 关奖励一枚，距下一枚 '+(20-s.stage%20)+' 关。'),btn('open:story','出征','sm'))+
    row('cup','同服排位',note('每 15 场主动胜利寄至同服邮箱，进度 '+c.wins%15+' / 15。'),btn('open:arena:1','竞技','sm'))+
    row('crown','无尽之塔',note('每攻克 30 层奖励一枚，当前第 '+s.tower+' 层。'),btn('open:tower','挑战','sm'))+
    row('cre6','三门执星者',note('三座星门的生涯纪录均达到 8 星，终身可领一枚。'),btn('open:rift:2','星门','sm'))+
    row('gift','大型庆典',note('启航庆典，以及每年 1、3、6、8、10、12 月上旬主题活动第三档。'),btn('open:event:1','查看','sm'))+
    flex(btn('open:chat:2','同服邮箱','blue wide'),'actions')+head('风印',c.marks+' 枚')+note('主线普通关首胜 1 枚、精英关 3 枚，高塔每 3 层 1 枚。每日活跃宝箱 2 枚，每档庆典挑战 3 枚或以上。同服排位每 5 胜寄出 2 枚。')+
    note('首件藏品在馆内陈列即生效，有空位时自动佩戴。重复收录提高佩戴增益，最多提升 20 次。集齐星座可获得常驻加成，同组佩戴另有额外效果。')+museum+
    flex(btn('open:tasks:1','每日委托','blue')+btn('open:event:1','庆典进度'),'actions')}
}
function links(s){
  const c=s.chronicle
  return {title:'英雄羁绊',wallet:false,html:banner('guild','相遇之章','招募全部对应成员即可点亮永久共鸣。')+
    C.CREW.map(([name,ids,attr],i)=>box(flex('<b>'+name+'</b>'+pill(attr+' +'+(ids.length===3?'5.5':'2.8')+'%','blue')+
    '<div class="grow"></div>'+btn('bond:'+i,c.links.includes(i)?'已激活':'点亮','sm',!C.linkActive(s,i)||c.links.includes(i)))+
    flex(ids.map(k=>action('hero:'+k,portrait(k)+'<span>'+HEROES[k].name+'</span>','bond-face'+(!s.heroes[k]?' unseen':''))).join(''),'bond-row'))).join('')}
}
function dispatchPanel(s){
  const c=s.chronicle,d=c.dispatch
  return {title:'飞艇派遣',wallet:false,html:banner('journey','巡岛航线','英雄可同时出战，等级越高，航程越短。')+
    (d?box(flex(portrait(d.hero)+'<div class="grow"><b>'+HEROES[d.hero].name+' · '+C.ROUTES[d.id][0]+'</b>'+note('剩余 <span id="return-time">'+Math.max(0,Math.ceil((d.at-s.clock)/1000))+'</span> 秒')+'</div>'+btn('recall','收取','sm'))):note('选择一条航线，委派一位英雄出航。关闭游戏后航程仍会继续。'))+
    C.ROUTES.map(([name,pic,gate,t,title,items],i)=>box(flex(img(pic,'row-pic')+'<div class="grow"><b>'+name+'</b>'+note(title+' · 约 '+(t/60000)+' 分钟')+'</div>'+btn('dispatch:'+i,s.stage<gate?W.stageTag(gate)+' 开放':'派遣','sm',!!d||s.stage<gate))+
      loot(C.dispatchYield(s,i)))).join('')+head('派遣履历')+note('累计完成 '+c.journeys+' 次，王城每级提高 6% 派遣物资。')}
}
function honors(s){
  const c=s.chronicle
  return {title:'远征成就',wallet:false,html:banner('guild','星旅勋章','已完成 '+c.achieved.length+' / '+C.medalGoals.length)+
    C.medalGoals.map(([label,name,n,value,r],i)=>box(flex('<div class="grow"><b>'+label+'</b>'+note(name+'　'+fmt(value(s))+' / '+fmt(n))+'</div>'+
    btn('honor:'+i,c.achieved.includes(i)?'已领':'领取','sm',c.achieved.includes(i)||value(s)<n))+
    bar(value(s),n,'','blue')+loot(r))).join('')}
}
function legacy(s){
  const c=s.chronicle
  return {title:'星脉专精',html:banner('journey','星脉共鸣','三条路线随时切换，供不同的战况选用。')+
    C.SPEC.map(([name,attr,pic],i)=>row(pic,name,note('提升全军'+attr+' '+[7.5,12,15][i]+'%'),btn('special:'+i,c.spec===i?'当前':'切换','sm',c.spec===i))).join('')+
    head('传承阶位 '+c.heirloom)+note('每完成一个大章节，即可消耗战术书和星砂点亮一阶，每阶永久提升 13% 基础生命与攻击。')+
    box(flex(cost(s,{book:12+c.heirloom*4,star:15+c.heirloom*2})+btn('inherit','点亮','sm',c.heirloom>=Math.floor(s.stage/20)),'spread'))}
}
export function extraPanel(s,p){
  return ({kit,menu,realm,vault,links,dispatch:dispatchPanel,honors,legacy})[p.key](s,p)
}
