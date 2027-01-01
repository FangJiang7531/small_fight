// 只使用本次对战实际采用的队伍。好友、排位和攻岛传标准化阵容，训练传本机实战阵容。
import {power,sum} from '../world.js'
import {HEROES,DRAGONS,TACTICS,TROOPS} from '../content.js'
import {img,esc,fmt,num,svg,inspectAttrs,bar,pill,note,flex,box} from '../ui.js'
import {sbtn,act,squadPreview} from './common.js'

const compared=(a,b)=>a===b?'战力相同':(a>b?'我方高 ':'我方低 ')+num(Math.abs(a-b))
const teamLine=(side,reverse)=>{
  const units=[...side.team.map(i=>['h'+i,HEROES[i].name,'hero:'+i]),...(
    side.dragon>=0?[[DRAGONS[side.dragon].pic,DRAGONS[side.dragon].name,'dragon:'+side.dragon]]:[])]
  return '<div class="sf-side'+(reverse?' sf-rival':'')+'">'+units.map(([pic,name,key],i)=>
    '<span'+inspectAttrs(key)+' aria-label="查看'+esc(name)+'" style="--i:'+i+'">'+img(pic,'',name)+'</span>').join('')+'</div>'
}
const troopBar=(n,col)=>'<i style="--n:'+n+'%;--bar:'+col+'"></i>'
const ratio=(v,total)=>100*v/Math.max(1,total)
export function matchup(a,b,action='',standard=false){
  const ours=power(a),theirs=power(b)
  const groups=TROOPS.map((t,i)=>{
    const left=a.army[i],right=b.army[i],high=Math.max(1,...a.army,...b.army)
    if(!left&&!right)return ''
    return '<div class="sf-count"><b>'+left+'</b><span>'+troopBar(ratio(left,high),'#77e5cd')+'</span>'+
      '<em'+inspectAttrs('troop:'+i)+' aria-label="查看'+t.name+'">'+img(t.pic)+t.name.slice(-2)+'</em>'+
      '<span>'+troopBar(ratio(right,high),'#ffb07c')+'</span><b>'+right+'</b></div>'
  }).join('')
  const title=(s,label,score)=>'<div><small>'+label+' · '+TACTICS[s.formation][0]+'</small><b>'+num(score)+'</b></div>'
  const dragon=(team)=>team.dragon<0?'无龙':DRAGONS[team.dragon].name
  return '<div class="sf-match">'+
    '<div class="sf-grounds">'+img('frontier','sf-back')+teamLine(a,false)+img('swords','sf-cross')+teamLine(b,true)+'</div>'+
    '<div class="sf-scores">'+title(a,'我方',ours)+'<em>'+compared(ours,theirs)+'</em>'+title(b,'对手',theirs)+'</div>'+
    '<div class="sf-share">'+troopBar(ratio(ours,ours+theirs),'#77e5cd')+'</div>'+
    '<div class="sf-sides"><span>'+dragon(a)+' · '+sum(a.army)+' 人</span><span>'+dragon(b)+' · '+sum(b.army)+' 人</span></div>'+
    groups+note((standard?'兵力按同服规则补齐。':'训练采用当前出战阵容。')+'点角色或兵种可查看详情。')+action+'</div>'
}

export function trainingRow(mine,foe,i,active){
  const a=power(mine),b=power(foe)
  return '<article class="sf-foe sf-tier-'+i+(active?' sf-picked':'')+'">'+
    '<div class="sf-mast">'+img(['meadow','frostline','caldera'][i],'sf-back')+
      img('h'+foe.team[0],'sf-ace')+'<div><b>'+esc(foe.name)+'</b>'+
      '<small>'+['新兵','老兵','精英'][i]+' · 电脑</small></div><em>'+compared(a,b)+'</em></div>'+
    '<div class="sf-challenge">'+squadPreview(foe,{showArmy:false,actions:sbtn('practice:'+i,'挑战')})+
    act('scout:'+i,(active?'收起': '阵容对照')+svg('right',13),'sf-open','切换与'+foe.name+'的阵容对照')+'</div>'+
    (active?matchup(mine,foe,sbtn('go:army:2','调整我方阵型','wide blue')):'')+'</article>'
}

const touring=[
  ['hall','议事厅','成员','crown','会长与副会长可扩建议事厅，提高全会人数上限。成员可按本周贡献或在线状态查看名册。'],
  ['forge','熔炉','增益','hammer','熔炉提升全会的讨伐攻防和冒险加成。成员共同筹集资金，会长与副会长负责升级。'],
  ['vault','宝库','贡献','chest','升级宝库可增加每次公会行动获得的贡献币。兑换的物资会寄到同服邮箱。'],
  ['raid','讨伐','首领','m15','每天可挑战两次。全会共同消耗首领生命，击败后开启下一层。'],
  ['supply','物资车','捐献','wood','每天可派车三次，使用公会额度。物资车带回公会资金、本周积分和个人贡献币。']
]
export function tour(focus){
  const row=touring.find(v=>v[0]===focus)||touring[0]
  const [,name,,pic,text]=row
  return '<div class="sf-hall-name">'+img('ensign')+'<b>公会导览</b><small>点建筑查看玩法</small></div>'+
    guildGrounds(null,null,row[0])+box(flex(img(pic,'sf-building')+'<div class="grow"><b>'+name+'</b>'+note(text)+'</div>'),'sf-tour')
}
// 位置对应 haven 原画中的城堡、兵舍、金矿、龙巢与风车。
export function guildGrounds(g,me,focus='',build=false){
  const signs=g?g.buildings.map(b=>[b.id,b.name,'Lv.'+b.level,'facility:'+b.id]):
    touring.map(([id,title,detail])=>[id,title,detail,'tour:'+id])
  if(g)signs.push(['raid','讨伐','余 '+Math.max(0,2-me.daily.raids),'go:guild:2'],
    ['supply','物资车','余 '+Math.max(0,3-me.daily.donations),'supplyDock'])
  return '<div class="sf-ground'+(build?' sf-work':'')+'">'+img('haven','sf-town','公会领地')+
    signs.map(([id,title,detail,key])=>act(key,'<b>'+esc(title)+'</b><small>'+detail+'</small>',
      'sf-pin sf-pin-'+id+(id===focus?' chosen':''),'查看'+title+'，'+detail)).join('')+'</div>'
}

export function works(g,access,focus){
  const selected=g.buildings.find(b=>b.id===focus)
  const list=selected?[selected,...g.buildings.filter(b=>b!==selected)]:g.buildings
  return '<div class="sf-facilities">'+list.map(b=>{
    const maxed=b.level>=b.max,afford=b.cost<=g.treasury
    const state=maxed?'已满级':!afford?'差 '+fmt(b.cost-g.treasury)+' 资金':access?'可升级':'资金充足'
    const tiers=Array.from({length:b.max},(_,n)=>'<i class="'+(n<b.level?'on':'')+'"></i>').join('')
    return box(flex(img(b.pic,'sf-building')+'<div class="grow"><b>'+esc(b.name)+'</b> '+pill('Lv.'+b.level,'blue')+
      '<div class="sf-steps">'+tiers+'</div><small>'+state+'</small></div>'+
      sbtn('build:'+b.id,maxed?'满级':'升级','sm',!access||maxed||!afford))+
      note(esc(b.desc))+(maxed?'':bar(g.treasury,b.cost,'资金 '+g.treasury+' / '+b.cost,'gold')),
      'sf-works'+(b===selected?' chosen':''))
  }).join('')+'</div>'
}
export function rosterTools(members,order){
  const sorted=[...members]
  if(order===1)sorted.sort((a,b)=>b.weekly-a.weekly||b.contribution-a.contribution||a.id-b.id)
  if(order===2)sorted.sort((a,b)=>Number(b.online)-Number(a.online)||b.weekly-a.weekly||a.id-b.id)
  const html='<div class="soc-war-nav sf-filter">'+['职务','本周贡献','在线优先'].map((title,i)=>
    act('membersBy:'+i,title,'soc-war-option'+(order===i?' chosen':''))).join('')+'</div>'
  return {sorted,html,highest:Math.max(1,...members.map(m=>m.weekly))}
}
export const contribution=(m,highest)=>'<div class="sf-contribution" aria-label="本周贡献 '+m.weekly+'">'+
  troopBar(ratio(m.weekly,highest),'#6edccd')+'</div>'
