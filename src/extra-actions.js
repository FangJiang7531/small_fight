import {prefersQuiet} from './quiet.js'
import {equipSeal,WAR_ART} from './war-art.js'
import {enlargedFolio} from './folio.js'
import {presentSet} from './regalia.js'
import {canSetScene,artPlate,BACKGROUNDS} from './collection.js'
import * as C from './chronicle.js'
import * as W from './world.js'
import {HEROES,ITEMS} from './content.js'
import {crestCard} from './extra-panels.js'
import {svg,img,action,btn,bar,box,flex,head,loot,rewards,note,portrait,fmt,num,res,tabs} from './ui.js'
export function handleExtra(ctx,a,k,j){
  const {s,commit,lacking,changeStat,open,showDialog,hideDialog,showLoot,toast,ceremony,refresh,p}=ctx
  const c=s.chronicle,i=+k,d=+j
  const pay=(cost,fn,title,tone)=>{
    if(!W.spend(s,cost)){lacking(cost);return}
    changeStat(fn,title,tone)
  }
  if(a==='scenery'){
    if(i===0||canSetScene(s,i-1)){
      c.scene=i;commit()
      toast(i?'已固定 '+BACKGROUNDS[i-1][1]:'前线将随章节更换')
    }
  }
  if(a==='seal'){
    if(!equipSeal(c,i)){toast('该阶六个部位尚未集齐');return}
    commit()
    toast(i?'军印已固定 · '+WAR_ART[i].name:'军印将随套装自动升阶')
    return
  }
  if(a==='regalia'){presentSet(ctx,i,d);return}
  if(a==='armorpiece'){open('kit',0,i);return}
  if(a==='choice'){p.i=i;refresh()}
  if(a==='temper'){
    if(c.armor[i]>=C.armorCap(s))return
    const before=c.armor[i]
    pay({ore:4+Math.floor(before/3)},()=>c.armor[i]++,'装备强化','temper')
    if(c.armor[i]>before){
      const rank=C.rankOf(c.armor[i]),promoted=C.rankOf(before)<rank
      ceremony.temper(document.querySelector('.gear-book .equipment.on .equip-tile'),rank,promoted)
      if(promoted)ceremony.promote(s,i,rank)
    }
  }
  if(a==='anvil'){
    if(c.anvil>=C.anvilMax(s)){open('castle');return}
    pay(C.anvilCost(s),()=>c.anvil++,'星铸台升级')
  }
  if(a==='study')pay({elixir:C.elixirCost(s)},()=>c.mastery++,'研习提升')
  if(a==='special')changeStat(()=>c.spec=i,C.SPEC[i][0]+'专精已启用')
  if(a==='inherit'&&c.heirloom<Math.floor(s.stage/20))pay({book:12+c.heirloom*4,star:15+c.heirloom*2},()=>c.heirloom++,'传承已点亮')
  if(a==='honor'){
    const [name,,goal,check,items]=C.medalGoals[i]
    if(c.achieved.includes(i)||check(s)<goal)return
    c.achieved.push(i);W.award(s,items);commit();showLoot(name,items)
  }
  if(a==='dispatch'){
    showDialog('选择派遣英雄',note(C.ROUTES[i][0]+' · 派遣不影响当前阵容')+
      '<div class="dispatch-choices">'+HEROES.filter(h=>s.heroes[h.id]).map(h=>action('send:'+i+':'+h.id,portrait(h.id)+'<b>'+h.name+'</b><small>Lv.'+s.heroes[h.id]+'</small>','swap-hero')).join('')+'</div>',[])
  }
  if(a==='send'){
    hideDialog()
    if(C.dispatch(s,i,d)){commit();toast(HEROES[d].name+' 已启航')}
  }
  if(a==='recall'){
    const items=C.recall(s)
    if(!items){toast('飞艇尚未返航。');return}
    W.award(s,items);commit();showLoot('飞艇返航',items)
  }
  if(a==='bond'&&C.linkActive(s,i)&&!c.links.includes(i))changeStat(()=>c.links.push(i),'羁绊激活')
  if(a==='reveal'){
    const before=C.album(c,i).complete
    const results=C.reveal(s,i,d)
    if(!results.length)return
    commit()
    const secret=i===1
    const title=secret?'天穹秘藏':'风语珍阁'
    const full=C.album(c,i).complete>before?note('第 '+(before+1)+' 册已集齐，下一册已开启。','good'):''
    const cards=results.map(id=>crestCard(id,false,c.sigils[id]).replace('<div ','<div data-inspect="sigil:'+id+'" role="button" tabindex="0" ')).join('')
    const id=results[0]
    const text=results.length===1?'<p class="crest-tale">'+C.SIGILS[id][1]+'</p>'+note('装备后 '+C.SIGILS[id][2]+' +'+(C.crestBonus(c,id)*100).toFixed(2)+'%'+(c.worn.includes(id)?'　·　已装备':'')):''
    const scene=secret?artPlate(s,id,{newEntry:true}):'<div class="reveal-scene">'+img('frontier','reveal-back')+'<div class="reveal-cards '+(results.length>1?'multiple':'')+'">'+cards+'</div></div>'+text
    const honor=full&&before===0?note(secret?'解锁天穹执印者与星夜王庭，全军生命、攻击 +5%。':'解锁风语收藏家，全军生命、攻击 +2%。'):''
    showDialog(title,scene+full+honor,
      [['收录','dark'],['前往图鉴','',()=>open('vault',2)]],secret?'astral-view':'journal')
    ceremony.present(secret?'celestial':'folio',Math.max(...results.map(C.grade)),false,results)
  }
  if(a==='folioPlay'&&C.SIGILS[i]){
    if(prefersQuiet(s)){toast('已开启减弱动效');return}
    ceremony.present(i>=8?'celestial':'folio',C.grade(i),false,[i],true);return
  }
  if(a==='inspect'){
    const owned=c.sigils[i],equipped=c.worn.includes(i),full=c.worn.length>=C.socketCount(s)
    const [name]=C.SIGILS[i]
    const equip=()=>{
      if(equipped)changeStat(()=>c.worn=c.worn.filter(k=>k!==i),'已卸下')
      else if(full)showDialog('选择替换的藏品',note('装备 '+name+'，换下哪一件？')+flex(c.worn.map((k,x)=>action('replaceRelic:'+x+':'+i,img('cre'+k,'row-pic')+'<b>'+C.SIGILS[k][0]+'</b>','swap-hero')).join(''),'center'),[])
      else changeStat(()=>c.worn.push(i),'已装备')
    }
    const tier=Number(i>=8)
    const actions=owned?[['返回','dark'],[equipped?'卸下':full?'替换':'装备','',equip]]:
      [['返回','dark'],[tier?'天穹秘藏':'风语珍阁','',()=>open('vault',tier)]]
    showDialog(tier?'星穹图鉴':'风语图鉴',artPlate(s,i,{preview:true})+btn('peek:sigil:'+i,'属性与获取方式','wide blue sm'),actions,tier?'astral-view':'astral-view wind-view')
  }
  if(a==='folioFull'&&C.SIGILS[i]){
    showDialog(C.SIGILS[i][0],enlargedFolio(s,i),[],'art-book folio-room')
  }
  if(a==='replaceRelic'){
    hideDialog()
    if(c.sigils[d]&&c.worn[i]!=null&&!c.worn.includes(d))changeStat(()=>c.worn[i]=d,'已替换')
  }
}
