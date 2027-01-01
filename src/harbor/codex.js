import {ITEMS,ITEM_QUALITY,EXCHANGE,TROOPS,HEROES,DRAGONS,GEAR,TECH,FEATURES,CHAPTERS,FOES,HERO_QUALITY,PACKS} from '../content.js'
import {SIGILS,QUALITY,markNames,grade,crestBonus,exhibitBonus,armorArt,rankOf,slotTitle,SKY_TARGETS,SLOTS,armorCap} from '../chronicle.js'
import {upgradeInfo,stageTag} from '../world.js'
import {fireTimer,fireCap} from './progress.js'

const story=['story','战役首通'],exchange=['shop:3','风铃兑换铺'],tasks=['tasks','主线与委托']
const records={
  coin:['港口日常流通的辉露。用来升级领地、培养英雄和训练士兵。','castle',[['realm','领地辉泉','采集侧重辉露'],['story','战役与重战','每场胜利均有产出'],tasks,['auto','领地生产','查看管家与采集效率']]],
  wood:['飞空艇和建筑用的木料，也是炼制松炭、升级星铸台的原料。','realm',[['realm','领地伐木','点底部的伐木'],['story','战役与重战','胜利可得'],['tasks:1','每日委托']]],
  food:['军团的口粮。训练兵种、提升英雄、烧制松炭都会消耗粮食。','army',[['realm','风车农场','采集侧重粮食'],['story','战役与重战'],tasks]],
  gem:['凝结了日光的琥珀，可按标价兑换训练材料、风羽和指定招募所需的招募令。','shop:3',[[...story,'普通关 18，首领关 95'],['event','庆典签到'],['tasks:1','每日委托','四项委托后领活跃宝箱'],['bag:1','魔物图鉴','首次击败后领取'],['pilot:1','航海日志']]],
  ore:['星铸工坊定向强化和铁匠铺锻造的材料，也可以与灵髓一起给锻炉添火。','kit',[['story','通过 1-3 起','战役与重战均有'],['tower','无尽之塔','每层首次攻克'],['furnace','前线巡守','每日前 40 只中每第 8 只 +2']]],
  scale:['巨龙用来蜕变的鳞片，可在龙巢唤醒新伙伴或提升龙的等级。','dragon',[['story','通过 1-5 起','战役与重战均有'],['raid','讨伐首领','每日前三次按伤害结算'],['tasks:1','每日委托','消灭 100 只魔物']]],
  seal:['竞技荣誉。风铃兑换铺接受勋章换取灵髓、星砂、战术书和招募令。','shop:3',[['arena','竞技演练','每日前 5 场有奖励'],['pilot','港湾灯树','点亮第七盏灯'],tasks]],
  book:['记录旧王国的战术。学院研究科技需要消耗这些书卷。','research',[['story','战役 1-10 起','首通可得'],['tower','无尽之塔','每层首次攻克'],['travel','云海远航','击败终点守卫'],['pilot:1','航海日志']]],
  feather:['扫荡最近通过的战役，每次扣除 1 枚。只收取重战奖励，不推进关卡。','sweep',[[...story,'每逢第 3 的倍数关首通 +1'],['rush','守卫矿车','每日前三场获胜可得']]],
  star:['英雄刻印星阶的材料，强化英雄的长期属性。','heroes',[[...story,'每 5 关首通'],['tower','无尽之塔','首次攻克'],['bag:1','魔物图鉴','首次发现奖励'],['pilot:1','航海日志']]],
  ticket:['直接指定一名已解锁的英雄加入军团。英雄画卷内标注了所需数量。','heroes',[[...story,'偶数关及每 5 关首通'],tasks,['event','庆典签到'],['travel','云海远航','完成旅程可得']]],
  elixir:['在星铸的军团研习中永久提高全军基础生命与攻击。也可以与精铁一起点火。','kit:1',[[...story,'每 5 关首通'],['furnace','巡守前线','每日前 40 只中每第 8 只 +1'],['pilot:1','航海日志']]],
  firepot:['点一次前线、铁砧或领地资源点消耗 1 点。无需炉火也能出征，额外补给可超过恢复上限。','furnace',[['furnace','炉火驿站','每日热茶、烧制松炭、灵髓点焰'],[...story,'普通关 +4，首领关 +15'],['tasks','主线与活跃宝箱','每项主线 +4，活跃宝箱 +20'],['pilot','点亮灯树','港灯和日志均能带回炉火'],['shop:1','军团补给','指定炉火礼包，模拟领取']]],
  windmark:['风语珍阁的入藏凭证。1 枚收录 1 页，按册内所示顺序补齐藏品。','vault',[[...story,'普通关 1 枚，首领关 3 枚'],['tower','无尽之塔','每 3 层 +1'],['tasks:1','每日活跃宝箱','完成四项每日委托 +2'],['event:1','限时庆典','完成各档活动挑战'],['arena:1','同服排位','每 5 场主动胜利寄出 2 枚']]],
  edict:['天穹秘藏的专属凭证。每枚对应一幅天穹藏品，收录顺序可提前查看。','vault:1',[[...story,'每 20 关整章首通 +1'],['tower','无尽之塔','每 30 层 +1'],['arena:1','同服排位','主动获胜满 15 的倍数寄至邮箱'],['event:1','大型庆典','指定月份上旬的第三档奖励'],['rift:2','三门执星者','三座星门各 8 星，终身一次']]]
}
const pct=x=>Number((100*x).toFixed(2))+'%'
const counts=(s,k)=>k==='windmark'?s.chronicle.marks:k==='edict'?s.chronicle.edicts:s.bag[k]
export const resourceHint=k=>records[k]?.[0]||''
export function destinations(paths,s){
  return paths.map(([to,label,detail='',gate=0])=>{
    const page=to.split(':')[0]
    const n=Math.max(gate,FEATURES[page]?.[0]||0)
    return {place:to,to:n>s.stage?'story':to,label,detail,locked:n>s.stage?'过 '+stageTag(n):''}
  })
}
export function lookup(s,key){
  if(!key||typeof key!=='string')return null
  const [type,id,param]=key.split(':'),i=Number(id)
  const c=s.chronicle
  let name='',gradeId=0,pic='',status='',text='',main='',paths=[],useLabel='前往使用',section='获取途径'
  if(Object.hasOwn(records,key)){
    ;[text,main,paths]=records[key]
    name=ITEMS[key]||markNames[key];pic=key;gradeId=ITEM_QUALITY[key]
    status='持有 '+counts(s,key).toLocaleString('en-US')
    if(key==='feather'&&!s.stage){main='story';useLabel='前往首战';text='通关 1-1 后开放快速扫荡。'+text}
    if(key==='firepot')status+=' / '+fireCap(s)+'　'+fireTimer(s)
    const defense={coin:'守住任意防区港门',ore:'每个防区首次守住港门',firepot:'城门完好时首次得星',elixir:'各防区专属目标',star:'各防区专属目标'}
    if(defense[key])paths=[...paths,['rampart','云港防线',defense[key]+' · 每枚星章只发一次'],['watch','逐风巡夜',({firepot:'受击目标与每日值夜',coin:'击败首领与每日值夜',ore:'各站首次击败首领',star:'击退目标与每日值夜',elixir:'各站首次完成击退目标'})[key]]]
    const ways=EXCHANGE.filter(a=>a[1]===key)
    if(ways.length)paths=[...paths,[...exchange,ways.map(([,k,n,cur,price])=>price+' '+ITEMS[cur]+' 换 '+n).join('，')]]
  }else if(type==='pack'){
    const item=PACKS.find(p=>p.id===id)
    if(!item)return null
    name=item.name;gradeId=item.price>=98?5:item.price>=30?4:item.price>0?3:1
    pic=item.pic;main='shop:'+item.tab;useLabel='查看明细'
    status='已领 '+(s.bundles[id]||0)+' 次'
    text=(item.desc||'固定物资，领取前可以查看全部内容。')+' 试玩版不扣款。'
    paths=[[main,'风铃商会',item.daily?'每日可领一次':item.once?'每份存档仅一次':'商会内模拟领取']]
  }else if(!Number.isInteger(i)||i<0)return null
  else if(type==='sigil'&&SIGILS[i]){
    const [title,lore,stat]=SIGILS[i],tier=Number(i>=8)
    name=title;pic='cre'+i;gradeId=grade(i)
    status=c.sigils[i]?'收录 '+c.sigils[i]+' 件　'+Math.min(21,c.sigils[i])+' 阶'+(c.worn.includes(i)?' · 已佩戴':''):'尚未入藏'
    text=lore+' 首次收录后全军'+stat+' +'+pct(exhibitBonus(i))+'。'+(c.sigils[i]?'当前':'首阶')+'佩戴再加 '+pct(crestBonus(c,i))+'，最多 21 阶。'
    main='museum:0:'+i;useLabel='星轨收藏馆'
    paths=[['vault:'+tier,tier?'天穹秘藏':'风语珍阁','用 1 枚'+(tier?'天穹敕印':'风印')+'按目录收录一页'],['vault:3','印记来源','查看里程碑和同服奖励'],['story','战役首通',tier?'每 20 关获得敕印':'每一关都有风印']]
  }else if(type==='armor'&&SLOTS[i]){
    const lv=c.armor[i],rank=param===undefined?rankOf(lv):Number(param)
    if(!Number.isInteger(rank)||rank<0||rank>6)return null
    name=slotTitle(s,i,rank);pic=armorArt(rank,i);gradeId=rank
    status='当前 Lv.'+lv+' / '+armorCap(s)+'　'+(rank<=rankOf(lv)?'已达成':'待进阶')
    text='星铸'+SLOTS[i][0]+'部，强化全军'+SLOTS[i][2]+'。'+(rank?'等级达到 '+SKY_TARGETS[rank]+' 时升至该品质。':'这是随行的初始武装。')+
      (rankOf(lv)<6?'此部位下次进阶在 Lv.'+SKY_TARGETS[rankOf(lv)+1]+'。':'已达到最高品质。')
    main='kit:0:'+i;useLabel='定向强化'
    paths=[['kit:0:'+i,'星铸工坊','消耗 '+(4+Math.floor(lv/3))+' 精铁强化一次'],['gather','主屏采集','每 5 次按顺序锻造一个部位'],['kit:2','套装图鉴','查看套装加成与军印']]
  }else if(type==='troop'&&TROOPS[i]){
    const t=TROOPS[i]
    name=t.name;pic=t.pic;gradeId=[1,1,2,3,4,5][i];main='army:0:'+i;useLabel='前往兵营'
    text=t.desc+' 基础生命 '+t.hp+'，攻击 '+t.atk+'，攻击间隔 '+t.rate+' 秒。';status='在队 '+s.army[i]+' 名　专精 '+s.trained[i]+' 级'
    paths=[[main,'兵营训练',Object.entries(t.cost).map(([k,v])=>ITEMS[k]+' × '+v).join('，'),t.gate],['army:1:'+i,'兵种专精','提升兵种基础能力',t.gate],['castle','扩建王城','提升军团编制上限']]
  }else if(type==='hero'&&HEROES[i]){
    const h=HEROES[i]
    name=h.name;pic='h'+i;gradeId=HERO_QUALITY[i];status=h.title+' · '+(s.heroes[i]?'Lv.'+s.heroes[i]:'未加入')
    text=h.skill+'　'+h.desc;main='hero:0:'+i;useLabel='查看英雄'
    paths=i?[['heroes','指定招募',h.cost+' 枚招募令',h.gate],['tasks','主线与每日委托','领取招募令']]:[['heroes','初始英雄','抵达风铃港时随行']]
  }else if(type==='dragon'&&DRAGONS[i]){
    const t=DRAGONS[i];name=t.name;pic=t.pic;gradeId=[5,3,2][i]
    status=t.element+' · '+(s.dragons[i]?'Lv.'+s.dragons[i]:'沉睡');text=t.skill+'　'+t.desc
    main='dragon:'+i;useLabel='前往龙巢';paths=[[main,i?'龙鳞唤醒':'通关 1-5 后同行','龙鳞可继续提升等级',t.gate],['raid','讨伐首领','获取龙鳞']]
  }else if(['gear','tech'].includes(type)&&(type==='gear'?GEAR:TECH)[i]){
    const forge=type==='gear',f=upgradeInfo(s,type,i)
    ;[name,pic]=forge?GEAR[i]:TECH[i]
    gradeId=Math.min(6,1+Math.floor(f.lv/10));main=(forge?'forge:':'research:')+i;status='Lv.'+f.lv+' / '+f.max;text=f.desc
    paths=[[main,forge?'铁匠铺打造':'学院研究',f.lv>=f.max?'已达当前上限':Object.entries(f.cost).map(([k,v])=>ITEMS[k]+' × '+v).join('，')],['story','主线战役',forge?'第 3 关起可获精铁':'第 10 关起首通可得战术书']]
  }else if(type==='foe'&&FOES[i]){
    const foe=FOES[i]
    name=foe.name;gradeId=i>=12?5:i>=7?3:1;pic=foe.pic;main='bag:1';section='出没地点';useLabel='魔物图鉴'
    status='已击败 '+s.codex[i]+' 只'
    text='在战役或冒险中击败后可登记图鉴，首见奖励可在背包领取。'
    paths=CHAPTERS.filter(z=>z.foes.includes(i)||z.boss===i).map(z=>{
      // 首章前两关三波最多包含前四种普通魔物，首领从每章第五关开始登场。
      const base=z.id*20,boss=z.boss===i,n=base+(boss?5:!base&&z.foes.indexOf(i)>=4?3:1)
      return ['story:0:'+n,'第 '+(z.id+1)+' 章 · '+z.name,stageTag(n)+(boss?' 首领关':' 起可能出现'),base]
    })
    if(!paths.length)paths=[['raid','讨伐首领','参与挑战']]
  }else return null
  return {key,name,quality:QUALITY[gradeId][0],grade:gradeId,pic,status,text,main,useLabel,section,paths:destinations(paths,s)}
}
