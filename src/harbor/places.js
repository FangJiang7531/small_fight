import * as W from '../world.js'
import {FEATURES,FOES,ITEMS,ITEM_QUALITY} from '../content.js'
import {QUALITY} from '../chronicle.js'
import {rankGlyph,jewelTrail} from '../rank-art.js'
import {action,btn,esc,fmt,img,svg,flex,head,loot,dot,asset} from '../ui.js'
import {place} from './scenes.js'

const districts=[
  ['港务','风铃港',['tasks','event','pass','honors','bag','shop','vip','vault']],
  ['远征','群岛一线',['story','watch','rampart','tower','travel','rush','raid','rift','hunt','sky','race']],
  ['领地','王城与军团',['realm','castle','army','heroes','kit','dragon','research','forge','links','legacy','dispatch','auto']],
  ['同盟','旅人集会所',['guild','arena','chat','regatta','profile','adventure']]
]
const alias={pass:'战令',vip:'特权',chat:'频道',profile:'档案',auto:'管家',help:'玩法手册'}
const pictures={army:'regiment',heroes:'visor',chat:'finch',vault:'journal',castle:'mill',bag:'satchel',guild:'ensign',story:'dial',links:'cre1',auto:'gizmo'}
function entry(s,k,caption='',pic=''){
  const [gate,title]=FEATURES[k]||[0,'']
  const name=caption||alias[k]||title
  const prompt=k==='tasks'&&(W.mission(s).ready||W.chestReady(s))||k==='event'&&!s.today.login||k==='bag'&&s.codex.some((n,i)=>n&&!s.questClaim.includes(i))
  const locked=s.stage<gate
  return action('open:'+k,img(pic||pictures[k]||place(k)[2])+'<b>'+name+'</b>'+
    (locked?'<small>'+svg('lock',10)+' '+W.stageTag(gate)+'</small>':dot(prompt)),
    'page-entry'+(locked?' sleeping':''),name+(locked?' · 通关 '+W.stageTag(gate)+' 开放':''))
}
export const grid=(s,keys)=>'<div class="menu-grid">'+keys.map(k=>Array.isArray(k)?entry(s,...k):entry(s,k)).join('')+'</div>'
export function menu(s){
  const q=W.mission(s),ships=[
    ['pilot','启航志',s.harbor.lights.length+' / 9 盏花灯','lantern0'],
    ['museum','收藏馆',s.chronicle.seen.length+' / 14 件','cre7'],
    ['furnace','炉火驿站',fmt(s.bag.firepot)+' 点炉火','kettle']
  ]
  const lead='<header class="port-roof"><div><small>'+esc(s.name)+' · '+W.level(s)+' 级</small><h2>风铃港</h2>'+
    '<b>'+img('swords')+fmt(W.force(s))+'</b></div>'+img('mailship','roof-ship')+'</header>'+
    action(q.ready?'claim:mission':'coach:lead',img('rally')+'<b>'+q.name+'</b><span>'+q.current+' / '+q.total+'</span><strong>'+(q.ready?'领取':'前往')+svg('right',14)+'</strong>','desk-order')+
    '<div class="harbor-shelves">'+ships.map(([k,name,caption,pic])=>action('open:'+k,'<span>'+name+'</span><small>'+caption+'</small>'+img(pic),
      'book-lead',name).replace('<button','<button style="--mural:url('+asset(place(k)[0])+')"')).join('')+'</div>'
  const tabs='<nav class="port-lanes" aria-label="手册索引">'+districts.map(([label],i)=>'<button type="button" data-pier="'+i+'" aria-pressed="'+(!i)+'">'+label+'</button>').join('')+'</nav>'
  const areas='<div class="menu-areas">'+districts.map(([,label,keys],i)=>'<section data-lane="'+i+'">'+
    head(label,keys.filter(k=>W.unlocked(s,k)).length+' / '+keys.length+' 已开放')+grid(s,keys)+'</section>').join('')+'</div>'
  return {wallet:false,title:'旅途手册',html:lead+tabs+areas,
    foot:flex(btn('open:settings',svg('settings',16)+' 设置与存档','blue grow')+btn('open:help','玩法手册','dark grow'))}
}
// 地点索引不生成第二页栈。使用有界的滚动距离，返回时按原位置恢复焦点。
export function bindPlaces(layer,root){
  let pending=0
  const adjust=scroll=>{
    const tabs=scroll.querySelectorAll('[data-pier]')
    if(!tabs.length)return
    const edge=scroll.getBoundingClientRect().top+tabs[0].parentNode.offsetHeight+14
    const atBottom=scroll.scrollTop+scroll.clientHeight>=scroll.scrollHeight-2
    let index=0
    for(const lane of scroll.querySelectorAll('[data-lane]'))if(lane.getBoundingClientRect().top<=edge||atBottom)index=+lane.dataset.lane
    tabs.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
  }
  layer.addEventListener('click',e=>{
    const tab=e.target.closest('[data-pier]')
    if(!tab)return
    const scroll=tab.closest('.sheet-main'),lane=scroll.querySelector('[data-lane="'+tab.dataset.pier+'"]')
    const top=lane.getBoundingClientRect().top-scroll.getBoundingClientRect().top+scroll.scrollTop-tab.parentNode.offsetHeight
    scroll.scrollTo({top,behavior:root.classList.contains('reduced')||matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
  })
  layer.addEventListener('scroll',e=>{
    if(!e.target.matches?.('[data-page=menu] .sheet-main'))return
    cancelAnimationFrame(pending)
    pending=requestAnimationFrame(()=>adjust(e.target))
  },true)
}

const groups=[
  ['领地物资',['firepot','coin','food','wood']],
  ['远征与军团',['ticket','feather','seal','book']],
  ['锻造与培养',['ore','elixir','star','scale']],
  ['星界凭证',['gem','windmark','edict']]
]
function slot(s,k){
  const q=ITEM_QUALITY[k],name=ITEMS[k]||({windmark:'风印',edict:'天穹敕印'})[k]
  const total=k==='windmark'?s.chronicle.marks:k==='edict'?s.chronicle.edicts:s.bag[k]
  return action('resource:'+k,'<span>'+img(k)+rankGlyph(q)+jewelTrail(q)+'</span><b>'+name+'</b><strong>'+fmt(total)+'</strong>',
    'locker-slot rarity-'+q+(total?'':' out'),name+' · '+QUALITY[q][0]+' · '+fmt(total)+'，查看获取途径')
}
function bestiary(s){
  return '<div class="beast-heading">'+img('m12')+'<div><small>群岛野外志</small><h2>魔物图鉴</h2><p>已发现 '+s.codex.filter(Boolean).length+' / '+FOES.length+' 种</p></div></div>'+
    '<div class="post-grid">'+FOES.map((f,i)=>{
      const seen=s.codex[i],done=s.questClaim.includes(i)
      return '<article class="foe-slip'+(seen?' found':'')+'">'+
        action('peek:foe:'+i,img(f.pic)+'<b>'+(seen?f.name:'未发现')+'</b><small>'+(seen?'击败 '+fmt(seen)+' 只':'查看出没地点')+'</small>',
          'foe-window','第 '+(i+1)+' 号 · 查看出没地点')+
        (done?'<em>'+svg('check',14)+' 已记录</em>':flex(loot({gem:30})+btn('claim:codex:'+i,seen?'领取':'未遇','sm',!seen),'spread'))+'</article>'
    }).join('')+'</div>'
}
export function bag(s,p){
  const kinds=groups.reduce((n,[,ids])=>n+ids.length,0)
  const owned=Object.keys(ITEMS).filter(k=>s.bag[k]).length+Number(!!s.chronicle.marks)+Number(!!s.chronicle.edicts)
  return {tabs:['物资','图鉴'],wallet:false,html:p.tab?bestiary(s):
    '<header class="hold-head"><small>风铃港 · 船舱</small><h2>物资仓库</h2><p>已存放 '+owned+' / '+kinds+' 种物资</p></header>'+
    groups.map(([label,keys],i)=>head(label,i?'':'点物品查看来源')+
      '<div class="supply-strip">'+keys.map(k=>slot(s,k)).join('')+'</div>').join(''),
    foot:p.tab?'':btn('open:shop:3','兑换物资','blue wide')}
}
