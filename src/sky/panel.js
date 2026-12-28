import {ROUTES,REGIONS,ORDERS,FLIGHT_TYPES,canFly,favor,stars,skyStars,skyLoot,gainFor} from './chart.js'
import {flightPower} from './progress.js'
import {DRAGONS} from '../content.js'
import {stageTag} from '../world.js'
import {img,svg,action,btn,loot,head,flex,note,pill,num} from '../ui.js'

export function chartLink(s){
  const n=skyStars(s)
  return action('open:sky',img('air0','sky-strip')+img('wing1','sky-lead')+
    '<span><b>龙翼巡空</b><small>'+(s.stage<11?svg('lock',13)+' 通关 1-11 开放':'驾龙迎击 · 三域星标 '+n+' / 108')+'</small></span>'+svg('right',24),'sky-link')
}
export function goalText(route){
  return ['击破首领','击败 '+route.required+' 名敌军','受伤 ≤ '+route.hitLimit+' 次']
}
export function starsRow(mask,labels){
  return '<div class="sky-tasks">'+labels.map((name,k)=>'<span class="'+(mask&(1<<k)?'lit':'')+'"><b>★</b>'+name+'</span>').join('')+'</div>'
}
export function entryOf(s,p){
  const zone=p.tab,r=ROUTES[zone*12+(p.pick?.[zone]??favor(s,zone))]
  const dragon=p.pilot??s.sky.preferred
  return {r,dragon}
}
export function skyPanel(s,p){
  const {r,dragon:d}=entryOf(s,p)
  const t=FLIGHT_TYPES[d],zone=r.zone,n=skyStars(s,zone)
  const status=s.sky.medals[r.id],todo=7^status
  const lock=r.gate>s.stage?'通关 '+stageTag(r.gate)+' 开放':!canFly(s,r.id)?'先通过本域第 '+r.i+' 站':''
  const artwork=img('air'+zone,'sky-land')+img('fleet'+(zone+6),'sky-chief')+
    '<div><small>'+r.region+'　'+r.number+'</small><b>'+r.name+'</b><em>首领 · '+r.boss+'</em></div>'
  const points=ROUTES.slice(zone*12,zone*12+12).map(u=>{
    const bits=s.sky.medals[u.id],open=canFly(s,u.id)
    const label=(u.i+1)+' 站 '+u.name+(bits?' '+stars(bits)+' 星':!open?' 未开放':'')
    return action('skyStop:'+u.i,'<b>'+(open?u.i+1:svg('lock',12))+'</b>'+
      '<em>'+(!open?stageTag(u.gate):'★'.repeat(stars(bits))+'☆'.repeat(3-stars(bits)))+'</em>',
      (u.i===r.i?'selected ':'')+(bits?'passed':'')+(open?'':' locked'),label)
  }).join('')
  const party=DRAGONS.map((v,i)=>action('skyPilot:'+i,img(v.pic)+'<b>'+v.name+'</b>'+(s.dragons[i]?'':svg('lock',13)),d===i?'selected':'','巡空搭档 '+v.name)).join('')
  return {wallet:false,tabs:REGIONS.map(z=>z.name),html:
    '<div class="sky-front">'+artwork+'</div>'+
    head('选择航站',n+' / 36 星')+
    '<nav class="sky-stops">'+points+'</nav>'+
    starsRow(status,goalText(r))+note(ORDERS[r.group][0]+' · '+r.waves+' 波　'+ORDERS[r.group][1])+
    head('巡空搭档','独立于主线阵容')+'<nav class="sky-pilots">'+party+'</nav>'+
    '<div class="sky-trait">'+pill(t.title,'blue')+' <b>'+t.skill+'</b>　威力 +'+((flightPower(s,d)-1)*100).toFixed(1)+'%'+note(t.style)+'</div>'+
    head(todo?'尚可获得':'本站已集齐',todo?'搭档默契 +'+gainFor(todo):'最佳积分 '+num(s.sky.best[r.id]))+
    (todo?loot(skyLoot(r,todo)):'')+
    note('首次击破首领得 1 星。获胜时完成额外目标可各得 1 星，分次达成也能保留。每颗星的奖励只领一次。')+
    note('龙巢默契每级增加 2% 巡空威力，龙等级每级增加 0.3%，最多计入 60 次升级。'),
    foot:flex(btn('skyGuide',svg('info',18)+' 玩法','blue')+
      btn('skyStart',lock||'飞往'+r.name,'grow big shine',!!lock))}
}
export function manual(){
  return '<div class="sky-manual">'+img('wing1')+
    head('单指飞行')+note('在战场任意位置按住拖动，可控制上下左右。自动射击，只判定龙背中心的白点。手指可以离开巨龙，翅尖无需避弹。')+
    head('躲开预警带')+note('先躲开红色虚线，再绕过首领的火线。每次受伤后有 1.25 秒保护，连斩中断。充能满后点击下方龙息，可清除场上的敌弹与预警。')+
    head('接住沿途补给')+
    ['火羽强化弹道 7 秒','雷珠充能 28 点','红心恢复 1 点生命'].map((name,i)=>flex(img(['flame','thunder','heart'][i])+name)).join('')+
    head('辅助操纵')+note('点击右上角「助飞」，巨龙会自动飞行和使用龙息。拖动战场即可接管。键盘可用方向键移动，空格释放龙息，Esc 暂停。')+'</div>'
}
