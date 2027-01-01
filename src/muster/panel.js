import {TROOPS,TACTICS,HEROES,DRAGONS,ITEMS} from '../content.js'
import * as W from '../world.js'
import {WEATHER} from '../battle.js'
import {img,action,detailImg,inspectAttrs,svg,fmt,num} from '../ui.js'
import {ORDERS,preferredOrder,orderFor,sandbox,quoteOrder,applyOrder} from './model.js'

const roles=['守护','对空','冲锋','溅射','穿甲','飞行']
const short=['盾卫','射手','骑兵','法师','弩手','狮鹫']
const colors=['#74cdf0','#8bdfa4','#ffad74','#c6a1ff','#e17f86','#ffde7f']
const insignia=['shield','feather','boot','flame','swords','u5']
const specialty=[
  '近身友军减伤 15%，其他盾卫除外。',null,null,
  '奥术弹爆炸，对目标周围敌人造成 50% 溅射伤害。',null,
  '飞行单位，挥翼对目标周围敌人造成 50% 溅射伤害。'
]
const selected=i=>i?' is-on':''
const delta=n=>n?'<em class="'+(n>0?'mu-plus':'mu-minus')+'">'+(n>0?'+':'−')+num(Math.abs(n))+'</em>':''
const press=(a,label,kind='',off=false)=>action(a,label,'mu-press '+kind,'',off)
const supplies=(s,value,back=false,signed=false)=>Object.entries(value).map(([k,n])=>
  '<span'+inspectAttrs(k)+' class="mu-stock '+(back?'mu-plus':s.bag[k]<n?'mu-minus':'')+'" aria-label="'+ITEMS[k]+' '+num(n)+' 详情">'+
  img(k,'',ITEMS[k])+(back?'+':signed?'−':'')+(signed?n:num(n))+'</span>').join('')
function split(s,army){
  const cap=W.teamCap(s)
  return '<div class="mu-ratio" aria-label="兵种配比">'+army.map((n,j)=>n?
    '<i style="--mu-c:'+colors[j]+';width:'+n*100/cap+'%" title="'+short[j]+' '+n+'"></i>':'').join('')+'</div>'
}
function picks(s,i,special){
  return '<div class="mu-picks">'+TROOPS.map((t,j)=>{
    const locked=s.stage<t.gate,label=locked?svg('lock',10)+W.stageTag(t.gate):special?'Lv.'+s.trained[j]:short[j]
    return action('muster:pick:'+j,'<i style="--mu-c:'+colors[j]+'">'+img('muster'+j)+
      (!locked?'<em>'+s.army[j]+'</em>':'')+'</i><span>'+label+'</span>',
      'mu-pick'+selected(j===i)+(locked?' is-locked':''),t.name+(locked?' 通关 '+W.stageTag(t.gate)+' 解锁':' 已编入 '+s.army[j]+' 名'))
  }).join('')+'</div>'
}
function readout(unit,after){
  const stat=(pic,label,value,gain)=>'<div>'+img(pic)+'<span>'+label+'</span><b>'+value+'</b>'+delta(gain)+'</div>'
  return '<div class="mu-profile">'+stat('heart','生命',num(unit.hp),after&&after.hp-unit.hp)+
    stat('swords','攻击',num(unit.atk),after&&after.atk-unit.atk)+
    stat('shield','护甲',Math.round(unit.armor*100)+'%')+'</div>'
}
function troop(s,p){
  const i=TROOPS[p.i]?p.i:0,t=TROOPS[i],n=W.troopCount(s),cap=W.teamCap(s),special=p.tab===1
  const locked=s.stage<t.gate,left=cap-n,lv=W.upgradeInfo(s,'trained',i),maxed=lv.lv>=lv.max
  const player=W.lineup(s),unit=W.fighterStats(player,'u',i)
  const next=special&&!locked&&!maxed?W.fighterStats({...player,trained:player.trained.map((v,j)=>v+Number(i===j))},'u',i):null
  const intro=!special&&s.harbor.hints&&!s.harbor.noted.includes('army')
  let art='<div class="mu-scene" data-troop="'+i+'">'+img('musterhall','mu-camp')+
    detailImg('muster'+i,'unit-pic','troop:'+i)+'<div class="mu-rank">'+img(insignia[i])+roles[i]+' · '+(t.range<100?'前排':'后排')+'</div>'+
    '<div class="mu-intro"><strong>'+t.name+'</strong><div>专精 Lv.'+lv.lv+'　'+(locked?'尚未解锁':'出战 '+s.army[i]+' 人')+'</div>'+
    readout(unit,next)+'</div><span class="mu-lens">'+svg('info',14)+' 点画查看</span></div>'
  art+='<div class="mu-skill">'+detailImg(t.pic,'mu-id')+'<span>'+(specialty[i]||t.desc)+'</span></div>'+picks(s,i,special)
  let controls='',foot=''
  if(locked){
    controls='<div class="mu-cost">'+svg('lock',15)+' 通关 '+W.stageTag(t.gate)+' 解锁'+t.name+'</div>'
    foot=press('open:story','前往出征','bright')
  }else if(special){
    controls='<div class="mu-stripe"><b>专精 '+lv.lv+' / '+lv.max+'</b><span>每级基础生命、攻击 +28%</span></div>'+
      '<div class="mu-steps">'+W.arr(Math.min(lv.max,18),j=>'<i class="'+selected(j<Math.ceil(lv.lv/Math.max(1,lv.max)*Math.min(lv.max,18)))+'"></i>').join('')+'</div>'+
      '<div class="mu-cost">'+(maxed?'专精已达王城当前上限':'升级消耗'+supplies(s,lv.cost))+'</div>'
    foot=maxed?press('open:castle','前往王城','bright'):press('up:trained:'+i+':10','连升至多 10 级')+press('up:trained:'+i,'提升专精','bright')
  }else{
    const batch=Math.min(left,5)
    controls='<div class="mu-cost"><span>每人消耗</span>'+supplies(s,t.cost)+'</div>'+
      '<div class="mu-buttons">'+press('train:'+i+':-1','遣返 1','quiet',!s.army[i])+
      press('train:'+i+':1','训练 1','',!left)+press('train:'+i+':5','训练 '+(batch<2?5:batch),'',batch<2)+'</div>'
  }
  if(!special){
    controls+='<div class="mu-stripe"><b>编制 '+n+' / '+cap+'</b>'+action('tab:3','更换编制 '+svg('right',14),'mu-link')+'</div>'+split(s,s.army)
    if(intro)controls+='<aside class="mu-coach">'+img('pico')+'<span>'+(left?'先补满队伍。士兵战后归队，遣返时全额返还材料。':'已满编。试试在军令里调兵，看看战力怎么变。')+'</span>'+action('coach:noted','明白','mu-link')+'</aside>'
    else controls+='<p class="mu-note">战后全员归队 · 遣返返还全部训练物资</p>'
    foot=(locked&&left?press('open:story','前往出征'):press('tab:2',img(TACTICS[s.formation][1])+TACTICS[s.formation][0]+' '+svg('right',14)))+
      (left?press('fill','一键补兵','bright'):press('open:story','满编出征','bright'))
  }
  const html='<div class="mu-stage">'+art+'<div class="mu-control">'+controls+'</div></div>'
  return {html,foot}
}

function table(s,draft,mini=false){
  const {units,front,back,weather,power,hp,dps}=sandbox(s,draft)
  const rows=[...new Set(units.map(u=>u.y))].sort((a,b)=>a-b)
  const soldiers=units.map(u=>{
    const line=rows.indexOf(u.y),y=rows.length>1?50+(line-(rows.length-1)/2)*Math.min(36,84/(rows.length-1)):50
    const x=50+(u.x-210)*.25,key=(u.type==='h'?'hero:':u.type==='d'?'dragon:':'troop:')+u.id
    return '<span class="mu-man '+u.type+(u.range<100?' front':' rear')+'" style="left:'+x+'%;top:'+y+'%;--mu-i:'+u.uid+'" data-slot="'+u.type+u.id+'">'+
      detailImg(u.pic,'mu-piece',key)+'</span>'
  }).join('')
  const stat=(label,n,change='')=>'<span>'+label+'<b>'+fmt(n)+'</b>'+change+'</span>'
  const forecast=WEATHER[weather]
  return '<div class="mu-table'+(mini?' compact':'')+'" style="--mu-rows:'+rows.length+'">'+img('musterboard','mu-board')+
    '<div class="mu-weather"><b>'+svg('flag',14)+' '+W.stageTag(s.stage+1)+' · '+forecast[0]+'</b><span>'+forecast[1]+'</span></div>'+
    '<div class="mu-lines">'+
    '<div class="mu-flank"><small>前</small>'+front+'</div><div class="mu-flank rear"><small>后</small>'+back+'</div>'+
    '<div class="mu-grid">'+soldiers+'</div></div>'+
    '<div class="mu-totals">'+stat('战力',power,delta(power-W.force(s)))+stat('生命',hp)+stat('面板秒伤',dps)+'</div></div>'
}
const options=(list,key,index)=>'<div class="mu-options">'+list.map(([name,pic],i)=>
  action('muster:'+key+':'+i,img(pic)+'<b>'+name+'</b>','mu-option'+selected(index===i))).join('')+'</div>'
function squad(s){
  const leaders=W.arr(W.slots(s),j=>{
    const id=s.team[j]
    return id===undefined?action('open:heroes',svg('plus'),'mu-empty','添加英雄'):
      action('hero:'+id,img('h'+id)+'<small>'+s.heroes[id]+'</small>','','查看'+HEROES[id].name)
  })
  if(W.unlocked(s,'dragon'))leaders.push(action('open:dragon',img(DRAGONS[s.dragon].pic)+'<small>'+s.dragons[s.dragon]+'</small>','','前往龙巢'))
  return '<div class="mu-squad"><span>领队</span>'+leaders.join('')+action('open:heroes','换将 '+svg('right',14),'mu-link')+'</div>'
}

function presets(s,p){
  const j=p.book||0,entry=s.presets[j],q=quoteOrder(s,entry)
  const head='<div class="mu-books">'+s.presets.map((item,i)=>action('muster:book:'+i,(item?svg('flag',14):'')+'预设 '+(i+1),'mu-book'+selected(i===j))).join('')+'</div>'
  let summary='保留当前英雄、兵种、阵型与巨龙'
  if(entry){
    const leaders=entry.team.map(id=>img('h'+id,'',HEROES[id].name))
    if(W.unlocked(s,'dragon')&&entry.dragon>=0)leaders.push(img('u'+(6+entry.dragon),'',DRAGONS[entry.dragon].name))
    summary='<div class="mu-file">'+leaders.join('')+' '+TACTICS[entry.formation][0]+' · '+W.sum(entry.army)+' 名士兵</div>'+
      split(s,entry.army)+(q?bill(s,q):'')
  }
  return '<div class="mu-files">'+head+'<div class="mu-record">'+summary+'</div>'+
    '<div class="mu-buttons">'+press('preset:save:'+j,entry?'覆盖保存':'保存当前','quiet')+
    press('preset:load:'+j,'采用预设','',!entry||!q)+'</div></div>'
}
function tacticIndex(s,p){
  return p.previewFrom===s.formation&&TACTICS[p.tactic]?p.tactic:s.formation
}
function strategy(s,p){
  if(p.previewFrom!==s.formation)p.previewFrom=null
  const i=tacticIndex(s,p),draft={formation:i},current=i===s.formation
  const html='<div class="mu-stage mu-strategy">'+table(s,draft)+
    '<div class="mu-control">'+options(TACTICS,'tactic',i)+
    '<div class="mu-rule"><b>'+(current?'已采用':'预览中')+'</b><span>'+TACTICS[i][2]+'</span></div>'+
    squad(s)+presets(s,p)+'</div></div>'
  const foot=press('tab:3','编制军令')+press('formation:'+i,(current?'已采用':'采用')+TACTICS[i][0],'bright',current)
  return {html,foot}
}
function bill(s,q,compact=false){
  const charge=supplies(s,q.cost,false,compact),refund=supplies(s,q.refund,true,compact)
  if(compact&&(charge||refund))return '<div class="mu-cost" aria-label="物资增减">'+charge+refund+'</div>'
  return '<div class="mu-cost">'+(charge?'补差'+charge:'')+(refund?'返还'+refund:'')+(!charge&&!refund?'无需物资':'')+'</div>'
}
function getPlan(s,p){
  const quote=quoteOrder(s,p.draft)
  if(quote&&(p.order===-1||ORDERS[p.order]))return {index:p.order,draft:p.draft,quote}
  const index=ORDERS[p.order]?p.order:preferredOrder(s),draft=orderFor(s,index)
  return {index,draft,quote:quoteOrder(s,draft)}
}
function command(s,p){
  const {index,draft,quote}=getPlan(s,p),full=W.sum(draft.army)>=W.teamCap(s)
  let caption=ORDERS[index]?.tip||'从现有队伍调兵。先减再加，确认后才会生效。'
  if(index===1&&s.stage<TROOPS[2].gate)caption='骑兵在 '+W.stageTag(TROOPS[2].gate)+' 开放。先用盾卫掩护射手强攻。'
  if(index===2&&s.stage<TROOPS[3].gate)caption='射手借疾风阵加速，优先击落空中目标。'
  if(index===3&&s.stage<TROOPS[4].gate)caption='弩手在 '+W.stageTag(TROOPS[4].gate)+' 开放。先用锋矢阵集火。'
  const editing=TROOPS.map((t,j)=>{
    const lock=s.stage<t.gate
    return '<div class="mu-edit'+(lock?' is-locked':'')+'" style="--mu-c:'+colors[j]+'">'+
      '<i'+inspectAttrs('troop:'+j)+' aria-label="查看'+t.name+'详情" class="mu-thumbnail">'+img('muster'+j)+'</i><span>'+short[j]+'</span>'+
      (lock?'<small>'+svg('lock',12)+W.stageTag(t.gate)+'</small>':
      action('muster:add:'+j,svg('plus',15),'','编入一名'+short[j],full)+'<b>'+draft.army[j]+'</b>'+
      action('muster:sub:'+j,'−','','撤下一名'+short[j],!draft.army[j]))+'</div>'
  }).join('')
  const html='<div class="mu-stage mu-orders">'+table(s,draft,true)+
    '<div class="mu-control">'+options(ORDERS.map(o=>[o.name,o.pic]),'order',index)+
    '<div class="mu-rule"><b>'+TACTICS[draft.formation][0]+'</b><span>'+caption+'</span></div>'+
    '<div class="mu-stripe"><b>拟编 '+W.sum(draft.army)+' / '+W.teamCap(s)+'</b>'+
    action('muster:current','沿用现阵','mu-link')+
    action('muster:recommend','本关推荐 · '+ORDERS[preferredOrder(s)].name+' '+svg('refresh',14),'mu-link')+'</div>'+
    split(s,draft.army)+'<div class="mu-editors">'+editing+'</div></div></div>'
  const foot='<div class="mu-order-foot"><div class="mu-ledger"><span>遣返 '+quote.retired+' · 新训 '+quote.trained+'</span>'+bill(s,quote,true)+'</div>'+
    '<div class="mu-buttons">'+press('tab:2','返回布阵')+press('muster:deploy',!quote.changed?'已采用':quote.affordable?'执行军令':'查看缺口','bright',!quote.changed)+'</div></div>'
  return {html,foot}
}

export function army(s,p){
  const page=p.tab===3?command(s,p):p.tab===2?strategy(s,p):troop(s,p)
  return {title:'军团作战室',wallet:p.tab===2?false:['food','coin','wood'],tabs:['训练','专精','布阵','军令'],...page}
}
export function handleMuster(s,p,k,d,{refresh,toast,lacking,changeStat}){
  if(k==='pick'&&TROOPS[d])p.i=d
  else if(k==='book'&&Number.isInteger(d)&&d>=0&&d<s.presets.length)p.book=d
  else if(k==='tactic'&&TACTICS[d]){
    p.tactic=d
    p.previewFrom=s.formation
  }else if(k==='order'&&ORDERS[d]){
    p.order=d
    p.draft=null
  }else if(k==='recommend'){
    p.order=preferredOrder(s)
    p.draft=null
  }else if(k==='current'){
    p.order=-1
    p.draft={army:s.army.slice(),formation:s.formation}
  }else if((k==='add'||k==='sub')&&TROOPS[d]&&s.stage>=TROOPS[d].gate){
    const {draft,index}=getPlan(s,p)
    const army=draft.army.slice()
    army[d]+=k==='add'?1:-1
    if(!quoteOrder(s,{army,formation:draft.formation}))return
    p.order=index
    p.draft={...draft,army}
  }else if(k==='deploy'&&p.tab===3){
    const {draft,quote}=getPlan(s,p)
    if(!quote.changed){toast('已采用当前编制');return}
    if(!quote.affordable){lacking(quote.cost);return}
    p.previewFrom=null
    changeStat(()=>applyOrder(s,draft),'军令已执行')
    return
  }else return
  refresh()
}
const pageSelector='.sheet[data-page=army]'
export function bindMuster(layer){
  // 向左右滑动主将画像即可浏览兵种。保留纵向滚动与轻触打开图鉴。
  let start=null
  layer.addEventListener('pointerdown',e=>{
    const hero=e.target.closest('.mu-scene')
    start=hero&&e.isPrimary?{x:e.clientX,y:e.clientY,id:e.pointerId,hero}:null
  })
  layer.addEventListener('pointercancel',()=>{start=null})
  layer.addEventListener('pointerup',e=>{
    if(!start||start.id!==e.pointerId)return
    const {x,y,hero}=start,dx=e.clientX-x
    start=null
    if(!hero.isConnected||Math.abs(dx)<40||Math.abs(dx)<Math.abs(e.clientY-y)*1.4)return
    const i=(+hero.dataset.troop+(dx<0?1:-1)+TROOPS.length)%TROOPS.length
    layer.querySelector('[data-a="muster:pick:'+i+'"]')?.click()
  })
  // 游戏操作会重画弹层。用上一次的棋子位置过渡到新布局，避免反复播放整页入场。
  layer.addEventListener('click',e=>{
    const button=e.target.closest('[data-a]'),old=button?.closest(pageSelector)
    if(!old||old.closest('.reduced')||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const key=button.dataset.a
    if(!/^(muster:|formation:|preset:load:|train:|up:trained:|fill$)/.test(key))return
    const oldTroop=old.querySelector('.mu-scene')?.dataset.troop
    const slots=new Map()
    for(const man of old.querySelectorAll('.mu-man')){
      if(!slots.has(man.dataset.slot))slots.set(man.dataset.slot,[])
      slots.get(man.dataset.slot).push(man.getBoundingClientRect())
    }
    requestAnimationFrame(()=>{
      const root=layer.querySelector(pageSelector)
      if(!root||root===old||!root.animate)return
      const tween=(el,from,ms=230)=>el?.animate([from,{transform:'none',opacity:1}],{duration:ms,easing:'cubic-bezier(.19,.8,.25,1)'})
      if(key.startsWith('muster:pick:')){
        const dir=+root.querySelector('.mu-scene')?.dataset.troop>+oldTroop?1:-1
        tween(root.querySelector('.unit-pic'),{transform:'translateX('+dir*12+'%)',opacity:.3},290)
        tween(root.querySelector('.mu-intro'),{transform:'translateX('+-dir*8+'%)',opacity:.35})
      }else if(key.startsWith('muster:book:'))tween(root.querySelector('.mu-record'),{transform:'translateY(.35em)',opacity:.2})
      else if(key.startsWith('train:')||key==='fill'||key.startsWith('up:')){
        tween(root.querySelector('.mu-intro'),{transform:'translateY(.45em)',opacity:.55})
        tween(root.querySelector('.mu-ratio,.mu-steps'),{transform:'scaleY(1.7)',opacity:.6})
      }
      for(const man of root.querySelectorAll('.mu-man')){
        const prev=slots.get(man.dataset.slot)?.shift()
        if(!prev){tween(man,{transform:'translateY(-.8em) scale(.5)',opacity:0});continue}
        const next=man.getBoundingClientRect()
        if(prev.left!==next.left||prev.top!==next.top)tween(man,{transform:'translate('+(prev.left-next.left)+'px,'+(prev.top-next.top)+'px)'},295)
      }
      if(slots.size)tween(root.querySelector('.mu-totals'),{transform:'translateY(.3em)',opacity:.45})
    })
  },true)
}
