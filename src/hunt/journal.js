import {LABELS,DRAGON_ART,MOVES} from './book.js'
import {summit,project,range} from './duel.js'
import {img} from '../ui.js'

export function intentMap(b,plan,chosen){
  return '<div class="duel-tactics">'+LABELS.map((label,i)=>{
    const red=plan.harm[i],weak=plan.weak===i
    const state=!range(b,i)?b.ice===i?'结冰':'太远':red?'伤害 '+red:'安全'
    return '<span class="'+(red?'red ':'')+(chosen===i?'chosen':'')+'"><b>'+label+'路'+(weak?' ◆':'')+'</b>'+state+'</span>'
  }).join('')+'</div>'
}

// 战斗和回看都从真实指令重演。只开放已经走过的回合，不提前揭示录影。
export function turnReview(open,run,turn){
  if(!turn)return ''
  const {id,hero,dragon,style,rank}=run,moves=[]
  let b=summit(id,hero,dragon,style,rank)
  for(const command of run.orders.slice(0,turn)){
    const step=project(b,command>>2,command%4)
    moves.push(step)
    b=step.after
  }
  return open(turn,turn-1,i=>{
    const v=moves[i],skill=v.a===3?DRAGON_ART[dragon]:MOVES[v.a]
    const result=v.killed?'终结':v.shattered?'破韧':v.repair?'敌军修复':v.iceCast?'凝时':v.harm?'受伤 '+v.harm:v.counter?'格挡':v.weak?'命中弱点':'未受伤'
    const track=moves.map((t,n)=>'<i class="'+(n===i?'selected ':'')+(t.harm?'clash':t.shattered?'break':'safe')+'"></i>').join('')
    return '<div class="wing-squad">'+img(skill[1])+'<div><strong>第 '+(i+1)+' 回合 · '+LABELS[v.x]+'路'+skill[0]+
      '</strong><span>'+v.plan.name+'　伤害 '+v.damage+'　'+result+'</span></div></div><div class="wing-legs" aria-hidden="true">'+track+'</div>'
  },'交战回合记录')
}
