import {RANK_WORDS,QUALITY,SKY_TARGETS,armorArt,armorGroups,slotTitle} from './chronicle.js'
import {RANK_GESTURE,rankGlyph,brackets} from './rank-art.js'
import {action,img,svg,note} from './ui.js'

const stories=[
  '','新芽长成冠冕，港口的第一支卫队从林间出发。',
  '当双燕贴着海浪掠过，巡航队在雾中找到了航线。',
  '两枚月牙相交的夜晚，铃兰在铁砧旁绽放。',
  '黎明的钟声响过三次，金鹰张开了羽翼。',
  '双龙在火山口留下齿印，铸匠用它刻出第一副龙甲。',
  '白羽铺成阶梯，群星在剑尖前展开第七扇门。'
]

export function presentSet({s,ceremony,showDialog,open},rank,slot=0){
  if(!Number.isInteger(rank)||rank<1||rank>6||!Number.isInteger(slot)||slot<0||slot>5)return
  const pieces=armorGroups(s.chronicle)[rank-1]
  const current=s.chronicle.armor[slot],owned=current>=SKY_TARGETS[rank]
  const name=slotTitle(s,slot,rank)
  const el='<section class="ceremony-stage atelier rarity-'+rank+'" data-tier="'+rank+'">'+brackets(rank)+
    '<div class="armament">'+img('halo'+rank,'wreath')+img(armorArt(rank,slot),'specimen',name)+'</div>'+
    '<div class="specimen-title"><small>'+rankGlyph(rank)+QUALITY[rank][0]+'　·　'+RANK_GESTURE[rank]+'</small><b>'+name+'</b></div>'+
    action('regalia:'+(rank===1?6:rank-1)+':'+slot,svg('left',19),'earlier-set','上一套')+
    action('regalia:'+(rank%6+1)+':'+slot,svg('right',19),'later-set','下一套')+
    '</section>'
  const options='<div class="sample-slots rarity-'+rank+'">'+s.chronicle.armor.map((v,i)=>action('regalia:'+rank+':'+i,img(armorArt(rank,i)),(i===slot?'viewed ':'')+(v>=pieces.level?'reached':''),slotTitle(s,i,rank))).join('')+'</div>'
  const desc=note(stories[rank],'set-story')+options+
    note('套装达成 '+pieces.count+' / 6　·　所选部位 Lv.'+current+' / '+pieces.level,owned?'good':'')
  showDialog(RANK_WORDS[rank]+' · 升阶预览',el+desc,[['返回','dark'],['再看一次','blue',()=>presentSet({s,showDialog,ceremony,open},rank,slot)],['去强化','',()=>open('kit',0,slot)]],'armory-display')
  ceremony.present('regalia',rank)
}
