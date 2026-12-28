import {SIGILS,grade,QUALITY} from '../chronicle.js'
import {HEROES,HERO_QUALITY} from '../content.js'
import {RANK_SOUND,rankGlyph,brackets} from '../rank-art.js'
import {img,action,esc} from '../ui.js'
import {plateFile} from '../folio.js'
import {penumbra} from './insignia.js'

const horizon=['windharbor','windharbor','air0','frostline','course1','caldera','starpalace']
const backdrops=['','绿枝落印','双燕归港','月轮交辉','曙光振翅','炎龙破晓','星河开卷']
function leaf(id,hero){
  const h=hero&&HEROES[id],rank=hero?HERO_QUALITY[id]:grade(id)
  return {rank,title:h?h.name:SIGILS[id][0],art:h?'tale'+id:plateFile(id),
    sub:h?h.title+' · '+h.role:SIGILS[id][1],detail:h?h.skill:SIGILS[id][2]}
}
function card(entry,i,group){
  const {rank,title,art,detail}=entry
  const angle=[-17,-9,0,9,17][i]||0
  return '<div class="leaf-space rarity-'+rank+'" style="--order:'+i+';--angle:'+angle+'deg">'+
    '<div class="turn-leaf">'+
      '<div class="gilt-cover">'+img('cover'+rank)+'</div>'+
      '<div class="gilt-front">'+img(art,'gilt-land',title)+brackets(rank)+
        '<div class="leaf-foot"><small>'+rankGlyph(rank)+QUALITY[rank][0]+'</small><b>'+esc(title)+'</b>'+
        (group?'':'<span>'+esc(detail)+'</span>')+'</div><div class="shine-through"></div></div>'+
    '</div></div>'
}
const soundLayers=(s,gain,play,key)=>{const cue=play(key,gain);if(cue)s.push(cue)}
// 此层只读取已给定的页码或英雄。结算和入队不受播放、跳过、重看、切后台影响。
export function arrivalShow(dialog,ids,hero,preview,play,onEnd){
  const items=ids.map(id=>leaf(id,hero)),multi=items.length>1
  const q=Math.max(...items.map(v=>v.rank))
  const category=hero?'英雄列传':ids[0]>=8?'天穹秘藏':'风语珍阁'
  const peak=multi?1.78:q>=5?1.96:1.55
  const life=multi?4.78:q>=5?4.34:3.56
  const stage=document.createElement('section')
  stage.className='port-theater rarity-'+q+(multi?' many-leaves':'')
  stage.setAttribute('aria-label',category+' · '+items.map(a=>a.title).join('、'))
  stage.style.setProperty('--peak',peak+'s')
  stage.style.setProperty('--life',life+'s')
  const front=items[0]
  const name=multi?'五页入册':hero?HEROES[ids[0]].title:front.title
  const caption=multi?items.map(x=>x.title).join(' · '):hero?HEROES[ids[0]].role+' · '+front.detail:front.sub
  stage.innerHTML=img(horizon[q],'theater-sky')+
    '<div class="theater-mist"></div><div class="theater-dial">'+img('halo'+q)+'</div>'+
    '<div class="theater-label"><small>◆　'+category+'　◆</small><strong>'+backdrops[q]+'</strong></div>'+
    '<div class="leaf-stage">'+items.map((v,i)=>card(v,i,multi)).join('')+'</div>'+
    '<div class="theater-ending"><small>'+rankGlyph(q)+(preview?'图鉴演出':hero?'战友加入':'典藏收录')+'</small><b>'+name+'</b><span>'+esc(caption)+'</span></div>'+
    action('skipShow','跳过','skip-show','跳过演出')
  dialog.classList.add('projecting')
  dialog.appendChild(stage)
  const audio=[]
  let stop,closed=false,timeout,peakPlayed=false,cued=0
  const finish=()=>{
    if(closed)return
    closed=true;clearTimeout(timeout)
    document.removeEventListener('visibilitychange',hidden)
    stop?.()
    dialog.classList.remove('projecting')
    stage.remove()
    onEnd()
  }
  const cancel=()=>{for(const a of audio)a.pause?.();finish()}
  function hidden(){if(document.hidden)cancel()}
  document.addEventListener('visibilitychange',hidden)
  function start(){
    if(closed||!stage.isConnected||document.hidden){finish();return}
    stage.classList.add('projecting-now')
    soundLayers(audio,.84,play,hero?'companion':'folio')
    stop=penumbra(stage,{mode:'arrival',grade:q,peak,life,
      onFrame:t=>{
        if(!peakPlayed&&t>=peak-.24){
          peakPlayed=true;soundLayers(audio,.82,play,RANK_SOUND[q])
        }
        if(multi&&cued<items.length&&t>=peak-.42+cued*.215){
          soundLayers(audio,.42,play,'folio')
          cued++
        }
        const phase=t<peak-.48?'approach':t<peak+.35?'turn':'portrait'
        if(stage.dataset.phase!==phase)stage.dataset.phase=phase
      },onEnd:finish})
  }
  const pending=[...stage.querySelectorAll('img')].map(pic=>pic.decode?.().catch(()=>{}))
  Promise.race([Promise.all(pending),new Promise(ok=>{timeout=setTimeout(ok,560)})]).then(start)
  return cancel
}
