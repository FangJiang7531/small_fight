import {AFFINITY,TUNE_RANKS,artOf,dragonBond} from './dragon-bond.js'
import {img,row,pill,note,bar,head,btn,flex,box} from './ui.js'

function meter(b){
  const max=AFFINITY[b.rank]
  return bar(b.xp,max||b.xp,'默契 '+b.rank+' 级　'+(max?b.xp+' / '+max:'已圆满'))
}
export function bondBar(s,id){
  const b=dragonBond(s,id),art=artOf(id,b?.path||0)
  return row(art.icon,art.skill+' '+pill((b?.cd||11).toFixed(1).replace('.0','')+' 秒'),note(art.desc)+(b?meter(b):''),b?btn('arts:'+id,'龙语','sm blue'):'','bond-row')
}
export function artsPanel(s,id){
  const b=dragonBond(s,id)
  if(!b)return ''
  return '<div class="bond-mast">'+img('wing'+(id*3+1))+'<div>'+head(b.art.name,['灼烧 · 追击','冰封 · 护盾','净化 · 鼓舞'][id])+meter(b)+'</div></div>'+
    flex(pill((id===2?'治疗量 +':'龙息伤害 +')+(b.rank-1)*2+'%','blue')+pill('技能冷却 '+b.cd.toFixed(1)+' 秒','good'),'actions')+
    head('选择龙语','可随时免费切换')+TUNE_RANKS.map((level,k)=>{
      const art=artOf(id,k),active=b.path===k,lock=b.rank<level
      return box(flex(img(art.icon,'row-pic')+'<div class="grow"><b>'+art.skill+'</b>'+note(art.desc)+'</div>')+
        (lock?pill('默契 '+level+' 级领悟') : btn('tune:'+id+':'+k,active?'正在使用':'使用此招',active?'sm green':'sm',active)),'dragon-verse'+(active?' active':''))
    }).join('')+
    head('默契来源','累计保留，最高 12 级')+note('带这条龙出战，主线首胜 +3，登塔首胜 +2，远航战斗胜利和当日有奖励的护送、讨伐胜利 +1。每级龙息伤害或治疗量 +2%，冷却缩短 0.2 秒。竞技与回放沿用基础龙语。')
}
