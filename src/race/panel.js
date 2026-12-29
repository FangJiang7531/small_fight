import {COURSES,stamp,canRace} from './course.js'
import {openRun,sameCourse,MAX_CODE,exportRun} from './replay.js'
import {hasTrail,medalLoot,routeFor,setTrail,trailNames} from './progress.js'
import {DRAGONS} from '../content.js'
import {img,svg,action,btn,head,note,loot,flex} from '../ui.js'
import {stageTag} from '../world.js'

export const medalNames=['完赛','铜章','银章','金章']
export const medals=r=>[r.bronze+' 环',r.silver+' 环',r.gold+' 环 · '+stamp(r.goldTime)+' 内']
export function raceLink(s){
  return action('open:race',img('course2','sky-strip')+img('flyer1','sky-lead')+
    '<span><b>龙翼竞速</b><small>'+(s.stage<20?svg('lock',13)+' 通关 '+stageTag(20)+' 开放':'穿环冲刺 · 周赛金章 '+s.race.crowns+' 枚')+'</small></span>'+svg('right',24),'sky-link race-link')
}
export function raceEntry(s,p){
  const id=COURSES[p.tab]?p.tab:0
  const route=routeFor(s,id),pilot=p.pilot??s.race.pilot
  const mine=s.race.records[id]?openRun(s.race.records[id]):null
  const friend=sameCourse(p.friend,route)?p.friend:null
  const target=p.solo?null:friend||mine
  return {route,pilot,mine,friend,target}
}
export function racePanel(s,p){
  const {route:r,pilot,mine,friend,target}=raceEntry(s,p)
  const id=r.id,enabled=canRace(s,id),q=s.race.medals[id]
  const title=(id===3?'周赛 · '+COURSES[r.zone].title:r.title)
  const header='<section class="air-ticket">'+img('course'+r.zone,'route-art')+img('flyer'+(pilot*3),'route-wing')+
    '<div><span>'+r.length+' 米　/　'+r.rings+' 环</span><strong>'+title+'</strong><span>'+r.subtitle+'</span></div>'+
    '<footer>'+(q?img('port'+(5+q)):'')+(mine?'最佳　'+stamp(mine.tick)+'　·　精准 '+mine.perfect:'尚无纪录')+
    action('air:guide',svg('info',15)+' 规则','flight-rule')+'</footer></section>'
  const tasks='<div class="race-prizes">'+medals(r).map((m,i)=>
    '<div class="'+(q>i?'earned':'')+'">'+img('port'+(6+i))+'<strong>'+(q>i?'已得':medalNames[i+1])+'</strong><span>'+m+'</span>'+loot(medalLoot(id,i+1))+'</div>').join('')+'</div>'
  const dragons=DRAGONS.map((d,i)=>action('air:pilot:'+i,img(d.pic)+(s.dragons[i]?'':svg('lock',14))+d.name,
    i===pilot?'selected':'',d.name)).join('')
  const trails='<div class="race-trails">'+trailNames.map((name,i)=>
    action('air:trail:'+i,'<i></i>'+(hasTrail(s.race,i)?'':svg('lock',12))+name,'vapor-'+i+(s.race.trail===i?' selected':''),name)).join('')+'</div>'
  const door=action('open:regatta',img('airteam')+'<span>同服周榜　·　公会接力</span>'+svg('right',16),'relay-portal')
  const raceInfo=target?((friend?'好友':'个人最佳')+'　'+stamp(target.tick)+'　·　'+target.passed+' 环'):'单独飞行'
  const run=enabled?'<div class="race-duel"><span>'+raceInfo+'</span>'+
    (target?btn('air:watch',svg('play',14)+'回放','sm blue'):'')+((friend||mine)?btn('air:solo',target?'单飞':'对飞','sm dark'):'')+'</div>':''
  return {title:'龙翼竞速',wallet:false,tabs:['风车湾','极夜冰原','晚樱长廊','周赛'],
    html:header+run+(id===3?door+note('每周一零点更换航线，刷新本周奖章与纪录。累计金章 '+s.race.crowns+' 枚。'):'')+
      (enabled?'':note('通关 '+stageTag(r.gate)+' 开放这条航线。','center'))+
      '<div class="race-pilots">'+dragons+'</div>'+trails+
      (id!==3?door:'')+head('穿环目标',id===3?'当周奖励':'首次达成奖励')+tasks+
      note('三条龙的竞速能力相同。沿底部横滑对准风环，正中穿过可更快充满冲刺。')+
      flex(btn('air:share','我的飞行码','sm blue',!mine)+btn('air:import','载入好友飞行码','sm')+(friend?btn('air:forget','移除','sm dark'):''),'actions'),
    foot:flex(btn('air:codes',svg('copy',16)+' 飞行码','blue')+btn('air:go',enabled?(target?'挑战纪录':'起飞'):'前往出征','big shine grow'),'actions')}
}
function manual(){
  return head('对准风环')+note('横滑或点按赛道移动。底部的白色标记跟随你的目标位置。龙背的光点进入风环即可计分，中心 6 格内算精准。')+
    head('积攒冲刺')+note('穿环 +35，精准 +50，满 100 可点冲刺，持续 2.4 秒。漏环只会暂时减速。电脑可用左右键移动，空格冲刺。')+
    head('选择线路')+note('青色带箭头的风环会移动。遇到并排双环可任选一侧。所有巨龙使用同样的速度与判定。')+
    head('对飞和奖章')+note('总用时最短的录影会成为自己的对手。同一时间先比精准再比穿环。银章解锁常驻赛道尾迹，周赛金章解锁夜航星。跑得更快也会保留历史最高奖章。')+
    note('飞行码只包含赛道、周次、搭档和操作轨迹。回放与对飞不会读写好友存档，周赛只接受本周录影。')
}
export function handleRace(s,p,key,i,{open,showDialog,input,toast,refresh,save,start}){
  if(p?.key!=='race')return
  const {route:r,mine,friend,target}=raceEntry(s,p)
  const share=()=>{if(mine)input('我的飞行码','长按全选并复制，发给好友即可与这次纪录对飞。',exportRun(mine),MAX_CODE,()=>{})}
  const load=()=>input('载入好友飞行码','粘贴完整飞行码。可观看好友录影，或在同一条赛道挑战。','',MAX_CODE,raw=>{
    let run
    try{run=openRun(raw)}catch{toast('飞行码不完整，请检查后再试。');return}
    if(!canRace(s,run.route.id)){toast('通关 '+stageTag(run.route.gate)+' 后才能挑战这条航线。');return}
    if(!sameCourse(run,routeFor(s,run.route.id))){toast('这份录影属于其他周赛。');return}
    p.friend=run;p.tab=run.route.id;p.solo=false
    refresh();toast('已载入 · '+run.route.title+' '+stamp(run.tick))
  })
  if(key==='guide')showDialog('追风手册',manual())
  if(key==='pilot'&&DRAGONS[i]){
    if(!s.dragons[i]){showDialog('搭档还在沉睡',note('可在龙巢唤醒'+DRAGONS[i].name+'。'),[['返回','dark'],['前往龙巢','',()=>open('dragon',i)]]);return}
    p.pilot=i;refresh()
  }
  if(key==='trail'&&trailNames[i]){
    if(!setTrail(s,i)){toast(i===4?'周赛金章解锁夜航星':COURSES[i-1].title+'银章解锁'+trailNames[i]);return}
    save(true);refresh()
  }
  if(key==='codes')showDialog('飞行码',note('用好友的操作录影对飞，或分享自己最快的一次。飞行码不含昵称和账户信息。'),
    [...(mine?[['分享纪录','blue',share]]:[]),['载入飞行码','',load]])
  if(key==='share')share()
  if(key==='import')load()
  if(key==='forget'&&friend){p.friend=null;p.solo=false;refresh()}
  if(key==='solo'){p.solo=!p.solo;refresh()}
  if(key==='go'){if(canRace(s,r.id))start(p,false);else open('story')}
  if(key==='watch'&&target)start(p,true)
}
