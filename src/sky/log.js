import {ORDERS} from './chart.js'
import {waveKind} from './flight.js'
import {img} from '../ui.js'

export const sampleWing=f=>({kills:f.kills,hits:f.hits,casts:f.casts})
const bossTip=['避开扇射，看到火线立刻横移。','观察两圈冰弹的缺口，贴着缺口移动。','红色预警出现时，留意两边的弹幕。']

// 以新一波入场为分段点。每段取累计值之差，包含该时段清掉的上一波残敌。
export function waveReview(open,f,events){
  const r=f.route,run=events.concat(sampleWing(f))
  const rows=Array.from({length:r.waves+1},(_,i)=>{
    const prev=run[i],next=run[i+1]
    const boss=i===r.waves,kind=boss?-1:waveKind(r,i)
    const enemy=boss?6+r.zone:[0,2,3,5][kind]
    const label=boss?'首领 · '+r.boss:'第 '+(i+1)+' 波 · '+ORDERS[kind][0]
    const tip=boss?bossTip[r.zone]:ORDERS[kind][1]
    if(!next)return {enemy,label,tip}
    const kills=next.kills-prev.kills,hits=next.hits-prev.hits,casts=next.casts-prev.casts
    return {enemy,label,hits,tip:'击败 '+kills+'　受伤 '+hits+'　龙息 '+casts+' 次'}
  })
  const focus=Math.max(0,events.length-1)
  return open(rows.length,focus,index=>{
    const row=rows[index]
    const track=rows.map((q,k)=>'<i class="'+(k===index?'selected ': '')+
      (q.hits===undefined?'':q.hits?'clash':'safe')+'"></i>').join('')
    return '<div class="wing-squad">'+img('fleet'+row.enemy)+'<div><strong>'+row.label+'</strong><span>'+row.tip+
      '</span></div></div><div class="wing-legs" aria-hidden="true">'+track+'</div>'
  },'敌情与飞行记录')
}
