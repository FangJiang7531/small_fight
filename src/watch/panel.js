import {img,detailImg,svg,action,btn,loot,note,fmt,head,bar} from '../ui.js'
import {DRAGONS,HEROES} from '../content.js'
import {stageTag} from '../world.js'
import {WATCH_LIMIT} from '../harbor/progress.js'
import {RUNS,WARDS,ARTS,INITIAL,TRAITS,available,awards,goals,daily,bounty,medals,setup} from './book.js'

const tag=id=>Math.floor(id/4)+1+'-'+(1+id%4)
export const watchLink=s=>action('open:watch',img('watchTale0','wn-cover')+
  '<span><b>逐风巡夜</b><small>'+(s.watch.active?'续战 · '+RUNS[s.watch.active.id].name:'走位迎击　·　'+medals(s.watch)+' / 36')+'</small></span>'+svg('right',18),'wn-link')
export const watchHome=s=>{
  const w=s.watch
  const label=w.active?'续战 '+tag(w.active.id):s.stage?'夜巡 '+medals(w)+'★':'夜巡 · 1-1'
  return action('open:watch',img('watchArt5')+'<span>'+label+'</span>'+svg('right',14),'wn-gate','逐风巡夜和巡守记录')
}
export const dragonName=id=>id<0?'破晓日轮':DRAGONS[id].skill
const echo=id=>id<0?'扫清弹幕并震击全场':[
  '全场龙息额外伤害 +32%','普通敌人冻结 1.5 秒','恢复 20% 生命'
][id]
const stage=s=>s.watch.active?.id??s.watch.focus
const currentHero=s=>s.watch.active?.pilot??s.watch.pilot
const station=(s,m)=>{
  const active=s.watch.active,w=s.watch,ok=available(s,m.id),r=w.records[m.id]
  const lock=!ok?(s.stage<m.gate?'通过主线 '+stageTag(m.gate):'先守住「'+RUNS[m.id-1].name+'」'):''
  const switchRun=active&&active.id!==m.id
  const next=lock?(s.stage<m.gate?'open:story':'watch:site:'+(m.id-1)):switchRun?'watch:site:'+active.id:'watch:go'
  const word=lock?(s.stage<m.gate?'前往主线':'查看上一站'):switchRun?'返回续战点':active?'继续巡夜':'迎战怪潮'
  const top='<div class="wn-poster">'+img('watchTale'+m.zone,'wn-cover')+'<div><small>'+m.ward.name+'　/　'+tag(m.id)+'</small>'+
    '<h2>'+m.name+'</h2><em>'+(lock||m.rule+'　·　'+m.arrival+' 秒首领抵达')+'</em></div></div>'
  const path=RUNS.slice(m.zone*4,m.zone*4+4).map(q=>{
    const marked=w.records[q.id].mark,selected=m.id===q.id
    return action('watch:site:'+q.id,'<i>'+(available(s,q.id)?q.id%4===3?img('crown'):tag(q.id):svg('lock',17))+'</i>'+
      '<span>'+[1,2,4].map(v=>'<b class="'+(marked&v?'gold':'')+'">★</b>').join('')+'</span>',
      'wn-stop'+(selected?' on':''),q.name)
  }).join('')
  const who=currentHero(s),params=active||setup(s,m.id,who),h=HEROES[who],init=INITIAL[who]
  const identity='<div class="wn-pilot">'+detailImg('h'+who,'','hero:'+who)+'<div><b>'+h.name+' <small>Lv.'+s.heroes[who]+' · '+h.role+'</small></b>'+
    '<p>'+TRAITS[who]+'</p><small>生命 '+params.max+'　伤害 '+params.pct+'%</small></div>'+
    action('watch:heroes',active?'出战中':'换人','wn-select','选择出战英雄',!!active)+'</div>'
  const gears='<div class="wn-combo">'+action('watch:guide',img('watchArt'+init)+'<span><small>起手武技</small>'+ARTS[init].name+'</span>','wn-manual')+
    action('watch:guide',img(params.dragon<0?'watchArt6':'u'+(6+params.dragon))+'<span><small>满能释放</small>'+dragonName(params.dragon)+'</span>','wn-manual')+'</div>'
  const tasks='<div class="wn-targets">'+goals(m).map((str,i)=>'<div class="'+(r.mark&(1<<i)?'earned':'')+'"><i>★</i><span>'+str+'</span>'+loot(awards(m,i))+'</div>').join('')+'</div>'
  const taskId=daily(s),claimed=w.day===s.today.day&&w.delivered,task=RUNS[taskId]
  const board='<article class="wn-job">'+img('lantern1')+'<div><span>今日值夜　·　'+(claimed?'已完成':'首胜可领')+'</span><b>'+task.name+'</b>'+
    loot(bounty(taskId))+'</div>'+action('watch:site:'+taskId,taskId===m.id?'当前站':'前往','wn-select','今日值夜',taskId===m.id)+'</article>'
  const stats=r.mark?'最佳 '+(r.time/30).toFixed(1)+' 秒 · 击退 '+r.kills+' · 连击 '+r.chain:'各星首次达成即领'
  return {html:top+'<nav class="wn-road" aria-label="四处巡夜站">'+path+'</nav>'+
    '<div class="wn-notes">'+identity+gears+head('巡夜目标',stats)+tasks+board+
    '<div class="wn-counter">'+img('m0')+'<div><b>巡守　'+s.today.watch+' / '+WATCH_LIMIT+'　累计 '+fmt(s.chronicle.foes)+'</b>'+bar(s.today.watch,WATCH_LIMIT)+
    '<p>主界面的小队会自动迎敌。每日前 40 只可得辉露，每 8 只另有精铁、灵髓和炉火。</p></div></div></div>',
    foot:'<div class="wn-foot">'+(active?btn('watch:drop','放弃本局','dark'):btn('watch:guide','巡夜手册','dark'))+btn(next,word,'big shine grow')+'</div>'}
}
export function watchPanel(s,p){
  const current=p.night??stage(s)
  const id=Math.floor(current/4)===p.tab?current:p.tab*4
  p.night=id
  return {title:'逐风巡夜',wallet:false,tabs:WARDS.map(q=>q.name),...station(s,RUNS[id])}
}
export const book=s=>{
  const total=medals(s.watch),base=s.watch.active||setup(s,s.watch.focus,s.watch.pilot)
  return '<div class="wn-guide">'+note('按住战场任意位置，向想走的方向拖动。松开停步，自动攻击最近的敌人。冲刺能穿过危险区域，短暂免疫伤害。')+
    note('拾取绿色光点可升阶。选择一门武技后马上生效，最多升至三级。满足组合条件即自动进阶，先后顺序不限。')+
    head('武技组合',total+' / 36 星')+
    ARTS.slice(0,4).map((a,i)=>'<section>'+img('watchArt'+i)+'<i>＋</i>'+img('watchArt'+a.need)+svg('right',13)+img('watchArt'+(i+8))+
      '<div><b>'+a.ascend+'</b><small>'+a.name+' III ＋ '+ARTS[a.need].name+' I</small><p>'+a.effect+'</p></div></section>').join('')+
    note('每得 3 星，所有巡夜英雄增加 2% 基础伤害和 3 点生命。英雄等级、王城和装备也会增强战力。')+
    note('能量满后手动施放'+dragonName(base.dragon)+'，清除飞来的弹幕。'+echo(base.dragon)+'。点右上角「手动」可开启自动施放。出发前可在龙巢更换搭档。')+
    note('巡夜不消耗炉火。每日首次通过值夜目标可领额外报酬。暂停可保存离开，选择武技时也会自动记录断点。')+'</div>'
}
export function handleWatch(s,p,k,i,{open,ask,showDialog,hideDialog,save,refresh,play,toast}){
  const w=s.watch
  if(k==='site'&&RUNS[i]){
    p.night=i
    if(p.tab!==RUNS[i].zone){p.tab=RUNS[i].zone;p.position=0}
    const view=document.querySelector('.sheet[data-page=watch] .sheet-main')
    if(view)view.scrollTop=0
    refresh();return
  }
  if(k==='go'){
    if(!available(s,p.night))return
    if(w.active&&p.night!==w.active.id){toast('先回到正在防守的巡夜站');return}
    play(p,p.night);return
  }
  if(k==='guide')showDialog('巡夜手册',book(s))
  if(k==='drop'&&w.active)ask('放弃本局巡夜',note('清除本局进度。已获得的星章、物资和最佳纪录都会保留。'),'放弃本局',()=>{
    const focus=w.active.id;w.active=null;w.focus=focus;save(true);refresh()
  })
  if(k==='heroes'&&!w.active){
    const list=HEROES.map(h=>{
      const n=h.id,joined=s.heroes[n]>0
      return action('watch:pilot:'+n,img('h'+n)+'<div><b>'+h.name+'　'+(joined?'Lv.'+s.heroes[n]:'未招募')+'</b><small>'+TRAITS[n]+'</small></div>'+
        img('watchArt'+INITIAL[n]),'wn-choose'+(n===w.pilot?' selected':''),h.name,!joined)
    }).join('')
    showDialog('选择领队','<div class="wn-roster">'+list+'</div>',[['前往英雄','dark',()=>open('heroes')],['返回','blue']])
  }
  if(k==='pilot'&&s.heroes[i]&&!w.active){
    w.pilot=i;hideDialog();save(true);refresh()
  }
}
