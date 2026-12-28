import {MASTERS,PLOTS,TRAITS,STYLES,DRAGON_ART,canHunt,goals,rewardFor,totalStars,stylesAllowed} from './book.js'
import {HEROES,DRAGONS} from '../content.js'
import {img,svg,action,head,note,btn,loot,flex} from '../ui.js'
import {stageTag} from '../world.js'
import {enterHunt,growth} from './progress.js'

export const starsLine=n=>[1,2,4].map(x=>n&x?'★':'☆').join('')
export function huntLink(s){
  const h=s.hunt
  const sub=s.stage<5?svg('lock',13)+' 通关 '+stageTag(5)+' 开放':h.active?'续战　'+PLOTS[h.active.id].name+' · 第 '+(h.active.orders.length+1)+' 回合':'三路读招　·　战星 '+totalStars(h)+' / 36'
  return action('open:hunt',img('sanctuary0','sky-strip')+img('master0','sky-lead')+
    '<span><b>破阵猎场</b><small>'+sub+'</small></span>'+svg('right',24),'sky-link hunt-link')
}
export function huntEntry(s,p){
  const h=s.hunt,z=p.tab||0,ids=[z*3,z*3+1,z*3+2]
  const first=ids.find(i=>canHunt(s,i)&&h.medals[i]!==7)??[...ids].reverse().find(i=>canHunt(s,i))??z*3
  const id=p.boss?.[z]??first
  const hero=p.hero??h.lead,dragon=p.dragon??h.dragon,style=p.style??h.style
  return {h,z,ids,id,plot:PLOTS[id],m:MASTERS[z],hero,dragon,style}
}
export function huntPanel(s,p){
  const {h,z,ids,id,plot,m,hero,dragon,style}=huntEntry(s,p)
  const open=canHunt(s,id),entry=h.active
  const record=h.fastest[id],mark=h.medals[id]
  const intro='<div class="hunt-cover">'+img(m.arena,'hunt-horizon')+img(m.art,'hunt-beast')+
    '<div><span>'+m.realm+'　·　第 '+(plot.tier+1)+' 战</span><b>'+m.name+'</b><small>'+m.tip+'</small></div></div>'
  const challenges='<div class="hunt-legs">'+ids.map(i=>action('hunt:select:'+i,
    '<small>'+(canHunt(s,i)?starsLine(h.medals[i]):svg('lock',12)+' '+stageTag(PLOTS[i].gate))+'</small><b>'+PLOTS[i].name+'</b>',i===id?'current':'')).join('')+'</div>'
  const lineup=[['hero',HEROES[hero].name,'h'+hero,TRAITS[hero][0]],['dragon',DRAGONS[dragon].name,DRAGONS[dragon].pic,DRAGON_ART[dragon][0]],['style','战法',STYLES[style][1],STYLES[style][0]]]
  const dock='<div class="hunt-load">'+lineup.map(([k,title,pic,info])=>action('hunt:'+k,img(pic)+'<span>'+title+'<b>'+info+'</b></span>')).join('')+'</div>'
  const pending=entry?'<div class="saved-hunt"><div><b>'+PLOTS[entry.id].name+' · 第 '+(entry.orders.length+1)+' 回合</b>'+note('正在交战，原阵容和招式已记下。')+'</div>'+btn('hunt:abandon','放弃','sm dark')+'</div>':''
  const tasks='<div class="hunt-stars">'+goals(plot).map((label,i)=>'<div class="'+(mark&(1<<i)?'done':'')+'"><span>'+(mark&(1<<i)?'★':'☆')+'　'+label+'</span>'+loot(rewardFor(plot,i))+'</div>').join('')+'</div>'
  const locked=plot.gate>s.stage?'通关 '+stageTag(plot.gate)+' 开放':'先击退「'+PLOTS[id-1]?.name+'」的首领'
  const main=entry?'继续交战':open?'进入猎场':plot.gate>s.stage?'前往出征':'前一战'
  return {title:'破阵猎场',tabs:['石卫','冰阙','熔炉','龙帝'],wallet:false,
    html:pending+intro+challenges+(!open?note(locked,'center'):'')+
      head('迎战配置','战星 '+totalStars(h)+' / 36')+dock+
      note(TRAITS[hero][1]+' '+DRAGON_ART[dragon][2])+
      head('战星目标',record?'最快 '+record+' 回合':plot.limit+' 回合后撤离')+tasks+
      note('先移到想打的位置，再点下方招式。每回合可以观察下一招，退出会保留进度。')+
      note('训练增益 '+growth(s,hero,dragon)+' / 6　·　英雄每升 20 级、搭档每升 25 级增加一级。'),
    foot:flex(btn('hunt:guide','战法册','dark')+(record?btn('hunt:replay','重看','blue'):'')+
      btn('hunt:go',main,'big shine grow'),'actions')}
}
function guide(){
  return head('先看脚下，再出招')+note('点选三路中的一格。红色表示将受攻击，亮金菱形表示首领弱点，两者可能重叠。冰阙起每次只能挪到相邻一路。')+
    head('出击与格挡')+note('出击攒 1 点龙焰，弱点出击攒 2 点。格挡抵消 22 点伤害，成功挡下时还会反击。龙焰上限 6。')+
    head('击破与龙技')+note('花 2 点龙焰削去 3 点韧性，打中弱点多削 1 点。韧性耗尽时打断当回合的进攻，下一回合伤害提高 65%。龙技消耗 5 点龙焰。')+
    head('阶段变化')+note('生命首次降到三分之二、三分之一时，首领攻击提高 2，韧性上限提高 1。少挨打、快速获胜可额外取得战星。每级训练增益增加 1 生命，每两级多打 1 点伤害。')+
    head('反复尝试')+note('每个战星的奖励只发一次，可以分几次达成。收集战星解锁战法。保存每场最快取胜的出招记录，可随时重看。')
}
const option=(what,i,pic,name,desc,selected,locked)=>action('hunt:set'+what+':'+i,img(pic)+'<span><b>'+name+'</b><small>'+desc+'</small></span>'+
  (locked?svg('lock',19):selected?svg('check',20):svg('right',16)),selected?'chosen':'',name,locked)
export function handleHunt(s,p,key,i,{open,showDialog,ask,hideDialog,refresh,save,play}){
  if(p?.key!=='hunt')return
  const {h,z,id,plot,ids,hero,dragon,style}=huntEntry(s,p)
  const picker=(title,entries)=>showDialog(title,'<div class="hunt-options">'+entries.join('')+'</div>',[])
  const select=n=>{p.boss??={};p.boss[z]=n;refresh()}
  if(key==='select'&&ids.includes(i))select(i)
  if(key==='guide')showDialog('猎场战法册',guide())
  if(key==='hero')picker('出战英雄',HEROES.map((u,k)=>option('hero',k,u.pic,u.name+' · '+TRAITS[k][0],TRAITS[k][1],hero===k,!s.heroes[k])))
  if(key==='dragon')picker('选择龙技',DRAGONS.map((d,k)=>option('dragon',k,d.pic,d.name+' · '+DRAGON_ART[k][0],DRAGON_ART[k][2],dragon===k,!s.dragons[k])))
  if(key==='style')picker('战法 · '+totalStars(h)+' 星',STYLES.map(([name,pic,n,desc],k)=>option('style',k,pic,name+(n?' · '+n+' 星':''),desc,style===k,k>=stylesAllowed(h))))
  if(key==='sethero'&&s.heroes[i]||key==='setdragon'&&s.dragons[i]||key==='setstyle'&&i>=0&&i<stylesAllowed(h)){
    p[key.slice(3)]=i;hideDialog();refresh()
  }
  if(key==='abandon'&&h.active)ask('放弃本次交战',note('将清除当前断点，不影响已有战星和最快纪录。'),'放弃',()=>{h.active=null;save(true);refresh()})
  if(key==='replay'&&h.bests[id])play(p,h.bests[id])
  if(key==='go'){
    if(h.active){play(p);return}
    if(plot.gate>s.stage){open('story');return}
    if(!canHunt(s,id)){select(id-1);return}
    if(enterHunt(s,id,hero,dragon,style)){save(true);play(p)}
  }
}
