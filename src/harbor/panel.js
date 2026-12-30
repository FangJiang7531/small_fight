import * as W from '../world.js'
import {img,detailImg,action,btn,bar,box,flex,head,loot,note,cost,res,switcher,fmt,svg,esc} from '../ui.js'
import {rankOf} from '../chronicle.js'
import {fireCap,fireTimer,fuelLeft,fuels,reserveOptions,CHAIN,maxChain,hasPress,pressCap,chainCount,WATCH_LIMIT} from './progress.js'

export const shopLevel=s=>[0,0,1,1,2,2,3][Math.min(...s.chronicle.armor.map(rankOf))]
export const shopName=['铜炉','岚翼炉','赤凤炉','天穹炉']
export const kilnPic=s=>'anvil'+shopLevel(s)
export const liveFire=s=>'<b data-bag="firepot">'+fmt(s.bag.firepot)+'</b><small> / '+fireCap(s)+'</small>'
const fireLine=s=>'<span class="fire-line">'+detailImg('firepot')+liveFire(s)+'<time data-flame>'+fireTimer(s)+'</time></span>'
const choices=(options,name,active,limit=Infinity)=>'<div class="order-count">'+options.filter(n=>n<=limit).map(n=>action('orders:'+name+':'+n,n===0?'不留':n+'',n===active?'on':'')).join('')+'</div>'
export function chainControls(s){
  const n=maxChain(s)
  return '<section class="dispatch-order">'+flex(img('rally')+'<div class="grow"><b>连续出征</b>'+
    note(n?(s.settings.chain?'本轮至多 '+chainCount(s)+' 场，战败即停。':'胜利 4 秒后自动出征下一关。'):'通关 1-9 或达 VIP 1 开放。')+'</div>'+
    (n?switcher('toggle:chain',s.settings.chain):btn('open:auto','调度','sm dark')))+
    (n&&s.settings.chain?choices(CHAIN,'batch',chainCount(s),n)+flex('首领前停下整编'+switcher('orders:boss',s.harbor.stopBoss),'spread'):'')+'</section>'
}
export function furnacePanel(s){
  const limits=fireCap(s)
  return {wallet:['wood','food','ore','elixir'],html:
    '<section class="hearth-view">'+img('forgeDeck','hearth-bg')+img(kilnPic(s),'hearth-stove')+'<div><small>风铃港 · '+shopName[shopLevel(s)]+'</small>'+
    '<h2>炉火储备</h2>'+fireLine(s)+bar(s.bag.firepot,limits,'','gold')+'<p>采集每次用 1 点<br>每 75 秒回 1 点</p></div></section>'+
    note('离线也恢复。每通关一整章，储量上限增加 8 点，最高 160 点。额外补给可超过上限，降到上限以下再计时。')+
    head('炉边补给','每日零点刷新')+fuels.map(([pic,name,desc,key,limit,gain,needs],i)=>{
      const left=fuelLeft(s,i)
      return '<div class="hearth-supply">'+detailImg(pic,'','firepot')+'<div><b>'+name+'　<em>+'+gain+'</em></b>'+
        (i?cost(s,needs):note(desc))+'</div>'+btn('fuel:'+i,left?(i?'添火':'领取')+' '+left+'/'+limit:'已用完','sm '+(i?'blue':''),!left)+'</div>'
    }).join('')+head('旅途中的火种')+
    [['story','rally','战役首通','普通关 +4，首领关 +15'],['tasks','scroll','主线与每日委托','每个主线任务 +4，每日活跃宝箱 +20'],
      ['pilot','lantern1','启航灯树','点亮港灯，完成旅程拿补给'],['watch','visor','巡守 · 今日 '+s.today.watch+'/'+WATCH_LIMIT,'前 40 只中，每第 8 只 +2，之后仅计战绩'],
      ['shop:1','kettle','港口炉火与远征工场','模拟领取指定的固定物资，不会扣款']].map(([key,pic,title,desc])=>
        action(key==='watch'?'home':'open:'+key,img(pic)+'<div><b>'+title+'</b><small>'+desc+'</small></div>'+svg('right',17),'source-path')).join(''),
    foot:flex(btn('open:auto','管家调度','grow blue')+btn('go:gather','回到锻炉','grow'))}
}
export function millPanel(s){
  const press=hasPress(s),limit=pressCap(s),owned=s.purchased.includes('auto')
  const auto=owned&&s.auto
  return {title:'管家调度',wallet:['firepot','food','coin','wood'],html:
    '<section class="hearth-view mill-view">'+img('forgeDeck','hearth-bg')+img('automill','hearth-stove')+'<div><small>风铃港 · 自动机工坊</small><h2>铜豆管家</h2>'+
    '<p>只在主屏消耗炉火<br>离开主屏即停</p>'+fireLine(s)+'</div></section>'+
    head('连续采集与锻造',press?'每批最多 '+limit+' 次':'1-10 开放')+
    (press?box(flex('<b>留下备用炉火</b>'+btn('open:furnace','补充炉火','sm blue'),'spread')+
      choices(reserveOptions,'reserve',s.harbor.reserve)+note('每次用 1 炉火，每 5 次自动铸造。达到预留量就停，随时可在主屏停止。')+
      flex([5,10,30,50].filter(n=>n<=limit).map(n=>btn('orders:start:'+n,n+' 次','grow '+(n===limit?'':'blue'))).join(''),'actions')):
      note('通关 1-10、拥有采集管家或达到 VIP 1 后，选择锻造批次和炉火保留量。'))+
    head('出征调度')+chainControls(s)+
    head('领地自动生产',auto?'生产中':owned?'已暂停':'未开启')+
    box(flex(img('mill','row-pic')+'<div class="grow"><b>每秒入库</b>'+loot(W.rate(s))+'</div>'+(owned?switcher('toggle:auto',s.auto):btn('open:shop','查看','sm blue')))+
      note('采集管家经营领地，离线最多积累 12 小时。生产不使用炉火，也不计入采集任务和锻造进度。'))+
    head('各地单次产出','每次消耗 1 炉火')+['plain','farm','mine','wood'].map((k,i)=>
      '<div class="hearth-supply">'+detailImg(['axe','food','coin','wood'][i])+'<div><b>'+['前线','风车农场','辉泉','林场'][i]+'</b>'+loot(W.harvestYield(s,k))+'</div>'+btn('quick:'+k,'采集','sm green')+'</div>').join('')+
    head('随远征提升效率')+note('连战 10 / 20 / 30 / 50 场分别在通关第 9 / 20 / 40 / 80 关或达到 VIP 1 / 2 / 4 / 6 开放。连锻 10 / 30 / 50 次分别在通关第 10 / 25 / 60 关或达到 VIP 1 / 3 / 5 开放。')+
    flex(btn('open:vip','特权详情','grow blue')+btn('open:story','出征地图','grow'),'actions'),
    foot:flex(btn('open:furnace','补充炉火','grow blue')+btn('home','返回工坊','grow'))}
}
