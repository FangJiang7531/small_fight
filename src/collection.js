import {prefersQuiet} from './quiet.js'
import {plateControls,bookEdges,plateFile,marginalia} from './folio.js'
import {rankGlyph} from './rank-art.js'
import {SIGILS,album,crestBonus,QUALITY,grade} from './chronicle.js'
import {inspectAttrs,img,action,btn,svg,head,bar,note,flex,pill} from './ui.js'

export const BACKGROUNDS=[
  ['windharbor','风铃草原',0,'白风车张开帆，邮船带来第一封信。'],
  ['frostline','冰镜峡湾',20,'冰雪折射出故乡的颜色。'],
  ['caldera','赤焰要塞',40,'守门的龙在火山中沉睡。'],
  ['starpalace','星夜王庭',60,'王庭的钟声穿过每一座浮岛。']
]
export const canSetScene=(s,i)=>!!BACKGROUNDS[i]&&(s.stage>=BACKGROUNDS[i][2]||(i===3&&s.chronicle.sigils.slice(8).every(Boolean)))
export const sceneIndex=s=>canSetScene(s,s.chronicle.scene-1)?s.chronicle.scene-1:Math.floor(s.stage/20)%4
export const backdropName=s=>BACKGROUNDS[sceneIndex(s)][0]
export function collectionTitle(s){
  return s.chronicle.sigils.slice(8).every(Boolean)?'天穹执印者':s.chronicle.sigils.slice(0,8).every(Boolean)?'风语收藏家':''
}
export function gallery(s){
  const c=s.chronicle,h=collectionTitle(s),active=sceneIndex(s)
  return head('前线风景',h?pill(h,'blue'):'通关大章解锁')+
    note('每个大章节都能遇见新的景色。固定风景只更改前线背景，战斗地形跟随关卡。')+
    '<div class="scenic-grid">'+BACKGROUNDS.map(([pic,name,gate,poem],i)=>{
      const locked=!canSetScene(s,i),on=i===active
      return action('scenery:'+(i+1),img(pic)+'<div><b>'+name+'</b><small>'+(locked?svg('lock',12)+'通关 '+(i)+'-20':on?c.scene?'已固定':'展示中':'设为前线')+'</small></div>',
        'scene-card'+(on?' active':'')+(locked?' locked':''),name+'，'+poem,locked)
    }).join('')+'</div>'+
    flex(btn('scenery:0',c.scene?'恢复跟随章节':'正跟随章节','blue wide',!c.scene),'actions')+
    head('典藏名衔')+note('集齐风语首册获得「风语收藏家」。集齐天穹首册，点亮星辉头像框、获得「天穹执印者」，同时可提前解锁星夜王庭。')+
    flex(btn('open:vault:2','查看图鉴','dark grow')+btn('open:vault:1','天穹秘藏','grow'),'actions')
}
export function artPlate(s,i,{newEntry=false,preview=false}={}){
  const c=s.chronicle,[name,lore,attr]=SIGILS[i],owned=c.sigils[i]
  const {index,n}=bookEdges(i),kind=i<8?'风语珍阁':'天穹秘藏'
  const q=grade(i),label=QUALITY[q][0]
  const detail=preview?' data-folio="'+i+'"':newEntry?inspectAttrs('sigil:'+i)+' aria-label="查看'+name+'详情"':''
  const arrows=preview?plateControls(i)+(prefersQuiet(s)?'':action('folioPlay:'+i,'演出','page-play','观看'+name+'的登场演出'))+action('folioFull:'+i,'赏画','art-zoom','全屏欣赏'+name):''
  return '<div class="star-plate rarity-'+q+(newEntry?' debut':'')+'"'+detail+'>'+img(plateFile(i),'star-paint',name)+
    marginalia(i,prefersQuiet(s))+
    '<div class="plate-top"><span>'+kind+'</span><b>0'+index+' ／ 0'+n+'</b></div>'+arrows+
    '<div class="plate-low"><small>'+rankGlyph(q)+label+' · '+(owned?Math.min(21,owned)+' 阶':'藏品预览')+'</small><b>'+name+'</b></div></div>'+
    '<p class="plate-lore">'+lore+'</p><div class="plate-stat">'+(owned?'装备时 ':'首阶效果 ')+attr+' +'+(crestBonus(c,i)*100).toFixed(2)+'%'+(c.worn.includes(i)?'　·　已装备':'')+'</div>'
}
export function galleryGoal(c,tier){
  const {ids,complete,held}=album(c,tier)
  const h=tier?'天穹执印者':'风语收藏家'
  const reward=tier?'生命与攻击永久 +5%，解锁星夜王庭和星辉头像框。':'生命与攻击永久 +2%。'
  return '<section class="volume-goal">'+flex('<strong>'+h+'</strong>'+pill(complete?'已达成':'首册 '+held+' / '+ids.length,complete?'good':'blue'),'spread')+
    bar(complete?ids.length:held,ids.length,'','blue')+note('集齐首册后，'+reward)+'</section>'
}
