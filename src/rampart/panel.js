import {img,action,svg,btn,note,head,loot,flex} from '../ui.js'
import {stageTag} from '../world.js'
import {FOES} from '../content.js'
import {medals,namesFor,canPlay,QUARTERS,GUNS,MISSIONS,DECREES,emblemReward,startFunds,roadsFor} from './book.js'
import {power,PERIOD} from './battle.js'

export function rampartLink(s){
  const r=s.rampart,m=MISSIONS[r.active?.id??r.focus]
  const sub=s.stage<3?svg('lock',13)+' 通关 '+stageTag(3)+' 开放':r.active?'续守 '+m.name+' · 第 '+(r.active.wave+1)+' 波':'筑塔守港　·　星章 '+medals(r)+' / 36'
  return action('open:rampart',img(QUARTERS[m.zone].art,'sky-strip')+img('bastion1','sky-lead')+
    '<span><b>云港防线</b><small>'+sub+'</small></span>'+svg('right',24),'sky-link')
}

const marks=mask=>[1,2,4].map(n=>'<i'+(mask&n?' class="lit"':'')+'>★</i>').join('')
const zoneId=(s,z)=>MISSIONS.find(m=>m.zone===z&&!s.rampart.marks[m.id])?.id??z*4
const num=m=>(m.zone+1)+'-'+(m.id%4+1)
export function rampartPanel(s){
  const r=s.rampart,id=r.focus,m=MISSIONS[id],z=m.zone,map=QUARTERS[z],total=medals(r)
  const play=canPlay(s,id),a=r.active,style=DECREES[r.doctrine],same=a?.id===id
  const strip='<nav class="rp-zones">'+QUARTERS.map((q,k)=>action('rampart:zone:'+k,img(q.art)+'<b>'+q.name+'</b>',k===z?'current':'')).join('')+'</nav>'
  const scene='<div class="rp-scene rp-map'+z+'">'+img(map.art,'rp-cover')+img('m'+map.enemy,'rp-raider')+
    '<div><small>防区 '+num(m)+'　 /　 '+m.waves+' 波　'+(roadsFor(m).length===1?'单路':'双路')+'</small>'+
    '<h2>'+m.name+'</h2><p>'+(m.boss?'首领 · '+FOES[map.enemy].name:map.motto)+'</p></div>'+
    '<span>'+img('rally')+'军令 '+startFunds(m,total,r.doctrine)+'</span></div>'
  const patrol='<div class="rp-patrol">'+MISSIONS.filter(q=>q.zone===z).map(q=>{
    const on=canPlay(s,q.id)
    return action('rampart:select:'+q.id,'<span>'+(q.boss?'首领':num(q))+'</span><small>'+(on?marks(r.marks[q.id]):svg('lock',13)+' '+stageTag(q.gate))+'</small>',
      (q.id===id?'current ':'')+(on?'':'shut'),q.name)
  }).join('')+'</div>'
  const status=a?'<div class="rp-keep"><span>'+img('shield')+MISSIONS[a.id].name+' · 第 '+(a.wave+1)+' 波</span>'+btn('rampart:abandon','放弃','sm dark')+'</div>':
    !play?note(s.stage<m.gate?'通关主线 '+stageTag(m.gate)+' 并守住前一处防线后开放':'先守住「'+MISSIONS[id-1].name+'」','center'):''
  const doctrine=action('rampart:orders',img(style[1])+'<span><b>军策 · '+style[0]+'</b><small>'+style[3]+'</small></span>'+svg('right',18),'rp-orders')
  const tasks='<div class="rp-emblems">'+namesFor(m).map((name,i)=>{
    const done=r.marks[id]&(1<<i)
    return '<div'+(done?' class="lit"':'')+'><i>★</i><span><b>'+name+'</b><small>'+['抵御所有波次。','城门耐久保留 12 点。',m.goal][i]+'</small></span>'+loot(emblemReward(m,i))+'</div>'
  }).join('')+'</div>'
  return {title:'云港防线',wallet:false,html:strip+scene+patrol+status+doctrine+
    head('星章 '+total+' / 36',r.best[id]?'最佳耐久 '+r.best[id]+' / 12':'本关首次达成即领')+tasks+
    note('每 3 枚星章，所有防区的初始军令增加 5。当前 +'+Math.floor(total/3)*5+'。'),
    foot:flex(btn('rampart:guide',svg('book',17)+' 守城册','dark')+
      btn('rampart:go',a?same?'继续守城':'返回续战':play?'前往布阵':s.stage<m.gate?'前往出征':'前一防区','big shine grow'),'actions')}
}

export function towerBook(){
  return '<div class="rp-ledger">'+GUNS.map((g,k)=>
    '<div>'+img(g.pic)+'<div><b>'+g.name+' · '+g.price[0]+' 军令</b><small>攻击 '+power({kind:k,level:1},0)+'　射程 '+g.reach+'　间隔 '+PERIOD[k]+' 秒</small>'+
    note(g.tip)+g.branches.map(([name,tip])=>note('<strong>'+name+'</strong>　'+tip)).join('')+'</div></div>').join('')+'</div>'
}
function guide(){
  return head('守好最后一道港门')+note('点战场上的空位，再点下方塔楼部署。弩楼擅长对空，炮台轰击地面。战斗中也能造塔。敌人抵达终点会扣除耐久，归零即失守。')+
    note('击败敌人与守住每波都会补充军令。点已建的塔升级，三级可选一种专精。拆除返还八成军令。军令只在本局有效。')+
    note('点「陨火」后瞄准敌群落点，造成范围伤害并短暂眩晕。自动迎敌只会开启下一波，建塔和陨火由你指挥。')+
    head('塔楼与专精')+towerBook()+
    head('防线长训')+note('每枚星章的奖励仅发放一次，可分几次战斗集齐。特殊星章在守城成功时检查阵容。攒到 5、12、22 枚星章可选新军策。')+
    note('每波开始前自动保存布阵。中途离开可从该波重新迎战，重试整关或放弃会清除该断点。')
}
export function handleRampart(s,p,k,d,{open,showDialog,hideDialog,ask,refresh,save,toast,play}){
  if(p?.key!=='rampart'||s.stage<3)return
  const r=s.rampart,total=medals(r)
  const select=id=>{r.focus=id;save();refresh()}
  if(k==='select'&&MISSIONS[d])select(d)
  if(k==='zone'&&QUARTERS[d])select(zoneId(s,d))
  if(k==='guide')showDialog('守城册',guide())
  if(k==='orders'){
    const list=DECREES.map(([name,pic,need,tip],i)=>{
      const locked=total<need
      return action('rampart:set:'+i,img(pic)+'<span><b>'+name+(locked?' · 还差 '+(need-total)+' 星章':'')+'</b><small>'+tip+'</small></span>'+
        svg(locked?'lock':i===r.doctrine?'check':'right',18),'rp-orders'+(i===r.doctrine?' chosen':''),name,locked||!!r.active)
    }).join('')
    showDialog('军策 · 星章 '+total,list+(r.active?note('该防线已布阵，完成或放弃后可以更换军策。'):note('一次只可选择一种军策。')),[])
  }
  if(k==='set'&&!r.active&&DECREES[d]?.[2]<=total){
    r.doctrine=d;hideDialog();save(true);refresh()
  }
  if(k==='abandon'&&r.active)ask('放弃本次防守',note('清除本次布阵和波次进度，保留已有的星章与纪录。'),'放弃',()=>{
    r.active=null;save(true);refresh()
  })
  if(k==='go'){
    const id=r.active?.id??r.focus
    if(s.stage<MISSIONS[id].gate){open('story');return}
    if(!canPlay(s,id)){select(id-1);toast('先守住上一处防线');return}
    play(p,id)
  }
}
