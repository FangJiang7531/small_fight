import {SEAS,FLEET,SCHOOLS,ORDERS,embark,steer,canSail,previewVoyage,connected,chartRows,choices,sailed,cargo,
  holdLoot,schoolId,landing,resonance,combatInfo,orderStatus,visitedStop,orderPlan} from './chart.js'
import {BLESS,FOES} from '../content.js'
import {WEATHER,weatherId} from '../battle.js'
import {stageTag} from '../world.js'
import {img,action,svg,head,note,loot,pill} from '../ui.js'

const islands=['port0','port1','port2']
const routeVerb={fight:'迎战',elite:'拦截',bless:'祈风',beacon:'点灯',cache:'打捞',boss:'决战'}
const requirements=sea=>'通关 '+stageTag(sea.stage)+(sea.trips?' 且返航 '+sea.trips+' 次':'')
const iconButton=(key,pic,text)=>action(key,img(pic)+'<span>'+text+'</span>','vx-aux')
const primary=(key,text,off=false)=>action(key,'<span>'+text+'</span>'+svg(off?'lock':'right',18),'vx-set-sail',text,off)
const pos=(x,y,xtra='')=>' style="left:'+x+'%;top:'+y+'%;'+xtra+'"'
const encounter=(v,node)=>{
  const {n,weather,leader,strength}=combatInfo(v,node)
  return {boss:FOES[leader],weather:WEATHER[weather??weatherId('travel',n)],power:Math.round(strength*100)}
}
const blessingText=n=>n===5?'每战开场获得 25% 生命护盾':BLESS[n][2]
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')

// 画布和按钮共用百分比坐标，航站尺寸始终按屏幕宽度与行距中较小的一项取值。
function path(a,b,kind){
  const dy=(a.y-b.y)*.55
  const d='M'+a.x+' '+a.y+' C'+a.x+' '+(a.y-dy)+' '+b.x+' '+(b.y+dy)+' '+b.x+' '+b.y
  return '<g class="vx-leg '+kind+'"><path d="'+d+'"/><path d="'+d+'"/></g>'
}
const stars=()=>'<div class="vx-dust" aria-hidden="true">'+seq(16,i=>'<i'+pos((13+i*61)%98,6+((i*37)%92),'animation-delay:-'+(i*.38)+'s')+'></i>')+'</div>'
const compass=(a,txt='航志')=>action(a,img('compass')+'<b>'+txt+'</b>','vx-compass')
const seabirds='<svg class="vx-birds" viewBox="0 0 150 55" aria-hidden="true"><path d="M2 18q14-7 19 6 7-8 17-2M26 36q11-4 18 6 7-9 20-5M80 9q9-6 17 3 8-8 14-4M88 28q6-3 10 4 6-6 12-3M123 19q9-4 12 5 7-9 12-6"/></svg>'

function assignment(v,docked=false){
  const job=orderStatus(v)
  if(!job)return ''
  const text=docked?'委托 · '+job.name:job.label+' '+job.current+'/'+job.target+job.unit
  const meter=docked?'':'<i class="vx-meter" aria-hidden="true">'+seq(job.target,i=>'<i'+(i<job.current?' class="filled"':'')+'></i>')+'</i>'
  return action('voyage:order',img(job.done?'waxseal':job.icon)+'<span>'+text+meter+'</span>'+svg(job.done?'check':'right',14),
    'vx-order'+(job.done?' achieved':''),'航运委托 · '+text)
}
function orderList(v){
  return '<section class="vx-journal vx-brief">'+ORDERS.map((_,i)=>{
    const job=orderStatus(v,i),chosen=i===v.order
    return '<div class="'+(chosen?'in-force':'')+'">'+img(job.icon)+'<span><b>'+job.name+'</b>　'+job.label+' '+job.target+job.unit+
      (chosen?pill('已选','good'):'')+note(job.hint)+loot(job.prize)+'</span></div>'
  }).join('')+'</section>'+note('只可选一份委托，完成首站后锁定。达成条件并击败终点首领可额外领取所列奖励。')
}
function orderReport(v,plan=null){
  const job=orderStatus(v)
  if(!job)return ''
  const lead=!plan?'':plan.ids.length?note('沿金色航标还需赢下 '+plan.fights+' 场战斗，含终点首领。届时可交付委托，带回 '+plan.boxes+' 箱货。','good'):
    note('当前航路最多可达 '+plan.ceiling+' '+job.unit+'。本次委托已无法交付，船运奖励仍可照常领取。','bad')
  return head(job.name,job.done?'已达标，返航交付':v.step?'已锁定':'首站前可更换')+note(job.label+' '+job.current+' / '+job.target+' '+job.unit+'。'+job.hint)+
    loot(job.prize)+lead+note(job.done?'以下返航清单已经包含这笔额外奖励。':'达成委托并击败终点首领可获得上述额外奖励。')
}
function port(s,v){
  const points=[{x:39,y:76},{x:65,y:48},{x:35,y:21}]
  const sea=SEAS[v.sea],ship=FLEET[v.hull],unlocked=canSail(s,v.sea)
  const html='<div class="vx-atlas vx-dock sea-'+v.sea+'">'+
    '<div class="vx-welcome"><b>返航 '+s.tripsDone+' 次</b><small>轻点岛屿选航线</small></div>'+
    compass('voyage:guide')+stars()+seabirds+
    '<svg aria-hidden="true" class="vx-lines" viewBox="0 0 100 100" preserveAspectRatio="none">'+
    points.map((b,i)=>path(points[i-1]||{x:15,y:98},b,i<=v.sea?'glow':'ahead')).join('')+'</svg>'+
    points.map(({x,y},i)=>{
      const available=canSail(s,i)
      return '<div class="vx-isle'+(v.sea===i?' chosen':'')+(!available?' locked':'')+'"'+pos(x,y,'--delay:-'+(i*1.9)+'s')+'>'+
        action('voyage:sea:'+i,img(islands[i])+'<span><em>'+(available?'第 '+(i+1)+' 海域':svg('lock',12)+' 未开放')+
          '</em><b>'+SEAS[i].name+'</b></span>','vx-island',SEAS[i].name)+'</div>'
    }).join('')+
    assignment(v,true)+'</div>'
  const foot='<div class="vx-entry vx-sea-'+v.sea+'"><div class="vx-itinerary">'+img(islands[v.sea],'vx-port-sign')+'<strong>'+sea.name+'</strong><b>'+sea.stops+' 站</b>'+
    '<button type="button" data-a="voyage:cargo">'+img('chest')+'返航清单'+svg('right',13)+'</button></div>'+
    '<p>'+(unlocked?sea.story:'开启条件 · '+requirements(sea))+'</p></div>'+
    '<div class="vx-toolbar">'+action('voyage:fleet',img(ship.pic)+'<span><small>切换飞艇</small><b>'+ship.name+svg('right',12)+'</b></span>','vx-vessel')+
    iconButton('open:army:2','regiment','编队')+primary('embark',unlocked?'启航':'未开放',!unlocked)+'</div>'
  return {html,foot,title:'云海远航',wallet:false}
}
function map(v,rows,options,focus,advanced,guideIds){
  const history=sailed(v,rows),last=history.at(-1)
  const y=i=>+(86-i*(75/(rows.length-1))).toFixed(3)
  const start={x:50,y:97}
  const spot=n=>({x:n.x,y:y(n.row)})
  const trail=rows.map((row,i)=>row.map(b=>{
    if(!i)return path(start,spot(b),v.trace[0]===b.id?'sailed':v.step===0?'glow':'spent')
    return rows[i-1].filter(a=>connected(a,b)).map(a=>{
      const seen=v.trace.includes(a.id)&&v.trace.includes(b.id)
      const hot=(a.id===last?.id||!last)&&b.row===v.step
      const left=b.row<=v.step||a.row===v.step&&!options.includes(a)
      const ideal=guideIds.includes(b.id)&&(a.id===last?.id||guideIds.includes(a.id))
      return path(spot(a),spot(b),seen?'sailed':ideal?'advised':hot?'glow':a===focus?'next':left?'spent':'ahead')
    }).join('')
  }).join('')).join('')
  const points=rows.flat().map(a=>{
    const done=history.includes(a),moving=options.includes(a),hover=a===focus
    const locked=!done&&!moving&&a.row<=v.step
    const status=hover?'已选':done?'已到达':moving?'可前往':locked?'航线已关闭':'预览'
    const ideal=guideIds.includes(a.id)
    const kind='vx-stop vx-'+a.type+(done?' passed':moving?' open':locked?' spent':' future')+(hover?' focus':'')+(ideal?' advised':'')
    const school=a.bless==null?null:schoolId(a.bless)
    const tag=done?svg('check',15):a.kind
    const label='第 '+(a.row+1)+' 站 · '+a.label+' · '+status+(ideal?' · 委托指引':'')
    return '<div class="vx-mark"'+pos(a.x,y(a.row))+'>'+
      action('voyage:look:'+a.id,'<span>'+img(a.icon)+(school!=null?'<i class="vx-school-'+school+'"></i>':'')+'</span><b>'+tag+'</b>',kind,label)+'</div>'
  }).join('')
  const now=last?spot(last):start,ship=FLEET[v.hull]
  const from=history.length>1?spot(history.at(-2)):start
  const old='--vx-old-x:'+from.x+'%;--vx-old-y:'+from.y+'%'
  const chorus=resonance(v).map((n,i)=>'<i class="vx-school-'+i+(n>1?' active':'')+'">'+n+'</i>').join('')
  return '<div class="vx-atlas vx-course sea-'+v.sea+'">'+stars()+seabirds+
    '<svg aria-hidden="true" class="vx-lines" viewBox="0 0 100 100" preserveAspectRatio="none">'+trail+'</svg>'+
    points+'<div class="vx-boat'+(last?'':' launch')+(advanced?' underway':'')+'"'+pos(now.x,now.y,old)+'>'+img(ship.pic)+'</div>'+
    '<div class="vx-chapter"><b>'+String(v.step+1).padStart(2,'0')+'</b><span>/ '+rows.length+' 站</span></div>'+
    compass('voyage:guide')+action('voyage:bless',chorus,'vx-chorus','查看三系祝福与共鸣')+assignment(v)+'</div>'
}
function selected(v,a,index){
  const next=landing(v,a),boxes=next.cargo+(next.extra||0)
  const battle=a.battle?encounter(v,a):null
  const tag=battle?(battle.weather[0]+' · '+(a.type==='elite'?'强敌':a.type==='boss'?'首领':'守卫')+' '+battle.power+'%'):'无需战斗'
  const blessing=next.bless==null?null:BLESS[next.bless]
  const text=blessing?blessingText(next.bless):a.type==='boss'?'战胜'+battle.boss.name+'，整船物资送回港口。':a.type==='cache'?'入舱物资在终点发放，每箱含精铁、龙鳞和星砂。':'同系已满，祝福折为两箱物资。'
  const title=blessing?SCHOOLS[schoolId(next.bless)].name+' · '+blessing[0]:a.type==='boss'?battle.boss.name:a.label
  const detail=action('voyage:detail:'+a.id,img(blessing?blessing[1]:a.icon)+
    '<span><strong>'+title+'</strong><small>'+tag+(boxes?'　+'+boxes+' 箱':'')+'</small></span>'+svg('info',17),'vx-forecast','查看'+a.label+'详情')
  return '<div class="vx-entry vx-sea-'+v.sea+' vx-event-'+a.type+'">'+detail+'<p>'+text+'</p></div>'+
    '<div class="vx-toolbar">'+iconButton('voyage:bless','journal','祝福 '+v.bless.length)+
    iconButton('voyage:cargo','chest','货舱 '+cargo(v))+iconButton('open:army:2','regiment','编队')+
    primary('route:'+index+':'+v.step,routeVerb[next.type])+'</div>'
}
function location(s,p){
  const v=s.travel||previewVoyage(s,p.sea??0,p.hull??0,p.order??0)
  const rows=chartRows(v),options=choices(v,rows)
  const guideIds=p.guiding&&s.travel?orderPlan(v,rows)?.ids||[]:[]
  const chosen=options.find(n=>n.id===p.stop)??options.find(n=>n.id===guideIds[0])??options[v.route]
  const index=Math.max(0,options.indexOf(chosen))
  return {v,rows,options,index,focus:options[index],guideIds}
}
export function voyagePanel(s,p){
  const {v,rows,options,index,focus,guideIds}=location(s,p)
  if(!s.travel){delete p.seenStep;delete p.guiding;return port(s,v)}
  const advanced=p.seenStep===v.step-1
  p.seenStep=v.step
  return {html:map(v,rows,options,focus,advanced,guideIds),foot:selected(v,focus,index),title:SEAS[v.sea].name,wallet:false}
}
function guide(v,active){
  const sea=SEAS[v.sea]
  return '<div class="vx-journal">'+head(sea.name,sea.stops+' 站')+note(sea.story)+
    note('从下向上，点亮相连的航标。点按航标查看详情，再按右下角确认。所有祝福只在本次航行生效。')+
    [['swords','哨站','获胜领悟祝福，装 1 箱货。'],['m14','强敌','敌方生命与攻击额外提升 30%，获胜领悟祝福，装 3 箱货。'],
      ['feather','圣坛','无需战斗，直接领悟祝福。'],['compass','灯塔','获得祝福并装 1 箱货，下一站可任选航标。'],['chest','货舱','直接装 4 箱货，胜过首领后结算。']]
      .map(([icon,name,desc])=>'<div>'+img(icon)+'<span><b>'+name+'</b>　'+desc+'</span></div>').join('')+
    head('风脉共鸣')+note('航标上的焰红、海蓝、岚紫光点代表三系祝福。收集 2 或 3 种同系祝福即可获得共鸣。相同祝福转为同系新祝福，全系集满后改为 2 箱货物。')+
    (active?head(FLEET[v.hull].name,'当前飞艇')+note(FLEET[v.hull].effect):'')+
    note('点右下角的委托查看条件。完成首站后锁定，可再点委托标出战斗较少的金色航路。中途回城或战败会保留航程。启航时锁定敌方强度，回城强化队伍后可以继续。')+'</div>'
}
function cargoSheet(v){
  const boxes=cargo(v)
  return head(SEAS[v.sea].name,'已装 '+boxes+' 箱')+note('以下是目前整船的预期收获。击败终点首领时一次入库。')+
    loot(holdLoot(v))+head('每箱追加')+loot({ore:4,scale:2,star:1})+note('途经哨站与强敌获得的战利品即时发放，已存入背包。')
}
function blessingSheet(v){
  const levels=resonance(v)
  return '<div class="vx-journal">'+SCHOOLS.map(({name,skills,effect,amount,icon},i)=>{
    const count=levels[i]
    return head(name+'　'+count+' / 3',count>=2?'已共鸣':'集齐两种开启')+
      '<div>'+img(icon)+'<span>'+effect+' '+amount[2]+'% / '+amount[3]+'%</span></div>'+
      skills.map(id=>'<div class="'+(v.bless.includes(id)?'vx-learned':'vx-waiting')+'">'+img(BLESS[id][1])+
        '<span><b>'+BLESS[id][0]+'</b>　'+blessingText(id)+'</span>'+(v.bless.includes(id)?svg('check',16):'')+'</div>').join('')
  }).join('')+note('同系共鸣取最高档。战斗中的总护盾上限为生命的 65%。')+'</div>'
}
function preview(v,node,status){
  const acquired=visitedStop(v,node),next=acquired||landing(v,node)
  const stat=node.battle?encounter(v,node):null
  const school=node.bless==null?null:SCHOOLS[schoolId(node.bless)]
  return '<div class="vx-journal">'+head('第 '+(node.row+1)+' 站',status)+
    (stat?'<div>'+img(stat.boss.pic)+'<span>'+stat.boss.name+' · 生命与攻击 '+stat.power+'%<br>'+stat.weather.join(' · ')+'</span></div>':note('无需战斗，抵达后立即生效。'))+
    (node.type==='beacon'?note('点燃灯塔，下一站可自由选择任意航标。'):'')+
    (school?head(school.name+'祝福',acquired?'已通过':node.row>v.step?'预计获得':'抵达后获得')+
      (next.bless!=null?'<div>'+img(BLESS[next.bless][1])+'<span>'+BLESS[next.bless][0]+' · '+blessingText(next.bless)+'</span></div>':note('同系已集满，额外装入 2 箱。'))+
      note('同系 2 / 3 种共鸣，'+school.effect+' '+school.amount[2]+'% / '+school.amount[3]+'%。'):'')+
    (node.type==='boss'?cargoSheet(v):note('共装货 '+(node.cargo+(next.extra||0))+' 箱，击败终点首领后送达。'))+'</div>'
}
export function handleVoyage(s,p,a,k,d,{commit,refresh,showDialog:show,ask,toast,launch,sound}){
  const showDialog=(title,body,actions)=>show(title,body,actions,'vx-log vx-log-'+(k==='look'?'detail':k))
  if(p?.key!=='travel')return
  const {v,rows,options,focus}=location(s,p)
  if(a==='embark'){
    if(embark(s,v.sea,v.hull,v.order)){delete p.stop;commit();sound('upgrade')}
    return
  }
  if(a==='route'){
    const i=Number(k)
    if(!s.travel||d!==v.step||!options[i])return
    const r=steer(s,i)
    if(!r)return
    p.sea=v.sea;p.hull=v.hull;p.order=Math.max(0,v.order)
    if(r.battle)p.stop=options[i].id
    else delete p.stop
    commit()
    if(r.battle)launch('travel')
    else{
      sound('loot')
      toast((r.bless!=null?'领悟「'+BLESS[r.bless][0]+'」':'')+((r.cargo||r.extra)?'　入舱 '+(r.cargo+(r.extra||0))+' 箱':''))
    }
    return
  }
  if(k==='sea'&&!s.travel&&SEAS[d]){p.sea=d;refresh()}
  if(k==='fleet'&&!s.travel){
    const content='<div class="vx-journal">'+FLEET.map((boat,i)=>'<div>'+img(boat.pic)+'<span><b>'+boat.name+'</b>　'+
      (boat.trips>s.tripsDone?pill('返航 '+boat.trips+' 次开放'):i===v.hull?pill('使用中','green'):'')+'<br>'+boat.effect+'</span></div>').join('')+'</div>'
    showDialog('选择飞艇',content,FLEET.filter(b=>b.trips<=s.tripsDone).map((b,i)=>[b.name,i===v.hull?'dark':'blue',()=>{p.hull=i;refresh()}]))
  }
  if(k==='order'){
    if(v.step){
      const plan=orderPlan(v,rows)
      const controls=plan?.ids.length?[['返回航图','dark'],[p.guiding?'撤掉指引':'标记航线','blue',()=>{
        p.guiding=!p.guiding;delete p.stop;refresh()
      }]]:undefined
      showDialog('航运委托',orderReport(v,plan)+cargoSheet(v),controls)
    }
    else showDialog('航运委托',orderList(v),ORDERS.map((job,i)=>[job.name,i===v.order?'dark':'blue',()=>{
      p.order=i
      if(s.travel){s.travel.order=i;commit()}else refresh()
    }]))
  }
  if(k==='cargo')showDialog('返航清单',orderReport(v)+cargoSheet(v))
  if(k==='bless')showDialog('风脉共鸣',blessingSheet(v))
  if(k==='guide'){
    const retreat=()=>ask('结束本次航行',note('本次航程、局内祝福和未运回的 '+cargo(v)+' 箱货物将被清空。已入库的战利品全部保留。'),'确认返港',()=>{
      if(s.travel!==v)return
      s.travel=null;delete p.stop;commit()
    })
    showDialog('船长航志',guide(v,!!s.travel),s.travel?[['结束航行','dark',retreat],['继续航行','blue']]:[['知道了','blue']])
  }
  if((k==='look'||k==='detail')&&s.travel){
    const node=rows.flat().find(n=>n.id===d)
    if(!node)return
    if(k==='look'&&options.includes(node)&&focus!==node){
      p.stop=node.id;refresh();return
    }
    const status=options.includes(node)?'航路相通':v.trace.includes(node.id)?'已经过':node.row>v.step?'后续航标':'航路不通'
    showDialog(node.label,preview(v,node,status))
  }
}
