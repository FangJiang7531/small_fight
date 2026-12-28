import {arrivalShow} from './visual/arrival.js'
import {RANK_BEAT,RANK_SOUND,RANK_SPAN,brackets,rankGlyph} from './rank-art.js'
import {QUALITY,armorArt,slotTitle,SKY_TARGETS} from './chronicle.js'
import {HEROES,HERO_QUALITY,ITEM_QUALITY,PACK_PICS} from './content.js'
import {action,img} from './ui.js'
import {penumbra} from './visual/insignia.js'

export const bestQuality=items=>Math.max(0,...Object.entries(items||{}).filter(([,n])=>n>0).map(([k])=>ITEM_QUALITY[k]||0))
const mailbox=()=>'<div class="mail-film" aria-hidden="true">'+[0,1,2,3].map(n=>img('mail'+n,'post-frame frame-'+n)).join('')+'</div>'

export function welcomeArt(heroId,pack,grade){
  if(heroId===null&&!pack)return ''
  let final
  if(heroId!==null){
    const h=HEROES[heroId]
    final='<div class="arrival rarity-'+HERO_QUALITY[heroId]+'">'+img('tale'+heroId,'arrival-paint',h.name)+brackets(HERO_QUALITY[heroId])+
      '<div class="arrival-copy"><small>'+rankGlyph(HERO_QUALITY[heroId])+QUALITY[HERO_QUALITY[heroId]][0]+'　·　'+h.role+'</small><span>'+h.title+'</span><b>'+h.name+'</b>'+
      '<p>'+img(h.icon)+h.skill+'</p></div>'+(pack?'<em>随礼入队</em>':'')+'</div>'
  }else{
    const label=pack.id==='auto'?'领地 · 永久生效':pack.days?'浮岛 · 月度补给':pack.once?'王室 · 特许送达':pack.daily?'风铃港 · 今日补给':'商船 · 已送达'
    final='<div class="parcel-note">'+img(PACK_PICS[pack.id]||pack.pic,'parcel-art',pack.name)+
      '<div><small>'+label+'</small><b>'+pack.name+'</b><span>已入库</span></div></div>'
  }
  return '<div class="ceremony-stage rarity-'+grade+(heroId!==null?' recruit':' delivery')+'"><div class="final-art">'+final+'</div>'+(pack?mailbox():'')+'</div>'
}

// 将演出与结算完全分离。所有触发入口先写入存档，播放、跳过、替换和关闭不会再次发奖。
export function createCeremonies({popup,sound,reduced}){
  let stop,voice,accent,ready=0,hammer,upgrade
  function skip(){
    ready++
    stop?.();stop=undefined
    voice?.pause();voice=undefined
    accent?.pause();accent=undefined
  }
  function present(mode,grade,hero=false,pages=null,previewOnly=false){
    skip()
    const dialog=popup.querySelector('.dialog')
    if(!dialog)return
    const stage=dialog.querySelector('.ceremony-stage,.star-plate,.reveal-scene')
    dialog.dataset.fx=mode;dialog.dataset.quality=String(grade)
    if(reduced()){sound('loot');return}
    if(pages?.length){
      stop=arrivalShow(dialog,pages,hero,previewOnly,sound,()=>dialog.classList.add('settled'))
      return
    }
    if(!stage){sound('loot');dialog.classList.add('pop-items');return}
    const ticket=ready
    const mail=mode==='delivery',sky=mode==='celestial',folio=mode==='folio'
    const preview=mode==='regalia'
    const peak=preview?RANK_BEAT[grade]:mail?.40:sky?.54:folio?.31:.43
    const life=preview?RANK_SPAN[grade]:Math.max(RANK_SPAN[grade],mail&&hero?2.26:sky?2.58:mode==='companion'?2.05:folio?1.75:1.62)
    const left=dialog.querySelector('.sheet-top>span')
    left.innerHTML=action('skipShow','跳过','skip-show','跳过演出')
    dialog.classList.add('showtime')
    if(sky||folio)stage.insertAdjacentHTML('beforeend','<div class="page-seal" aria-hidden="true">'+img(sky?'edict':'windmark')+'</div>')
    const settle=()=>{
      dialog.classList.remove('showtime','expose')
      dialog.classList.add('settled')
      left.replaceChildren()
      stage.querySelector('.page-seal')?.remove()
      stage.querySelector('.mail-film')?.remove()
    }
    stop=settle
    const begin=()=>{
      if(ticket!==ready||!stage.isConnected)return
      if(document.hidden){settle();return}
      voice=sound(preview?RANK_SOUND[grade]:mode)
      if(!preview&&!sky&&grade>=2)accent=sound(RANK_SOUND[grade],mail?.38:.63)
      dialog.classList.add('expose')
      let prev=-1
      stop=penumbra(stage,{grade,mode,peak,life,
        onFrame:t=>{
          const frame=t<.13?0:t<.25?1:t<.39?2:t<.72?3:4
          if(frame!==prev){stage.dataset.frame=String(frame);prev=frame}
        },
        onEnd:settle
      })
    }
    // 慢网也能跳过，不让等待插画解码占据弹窗。
    const pictures=[...stage.querySelectorAll('img')].map(e=>e.decode?.().catch(()=>{}))
    Promise.race([Promise.all(pictures),new Promise(ok=>setTimeout(ok,360))]).then(begin)
  }
  function temper(tile,grade,promote){
    if(!tile||reduced())return
    hammer?.()
    if(promote)sound(RANK_SOUND[grade])
    hammer=penumbra(tile,{mode:'temper',peak:.045,life:promote?.9:.62,grade})
    tile.animate([
      {transform:'scale(.91)'},
      {transform:'scale('+(promote?1.24:1.12)+')',filter:'brightness(1.55)',offset:.32},
      {transform:'scale(.99)',offset:.78},{transform:'scale(1)'}
    ],{duration:promote?540:350,easing:'ease-out'})
  }
  function promote(state,slot,rank){
    if(reduced()||!rank||!popup.hidden)return
    const fx=document.getElementById('effects')
    if(!fx)return
    upgrade?.()
    const card=document.createElement('div')
    card.className='promotion rarity-'+rank
    card.setAttribute('aria-hidden','true')
    const count=state.chronicle.armor.filter(x=>x>=SKY_TARGETS[rank]).length
    const label=count===6?'全套共鸣':count===1?'首次升阶':count+' / 6 件'
    card.innerHTML='<figure>'+img('halo'+rank)+img(armorArt(rank,slot))+'</figure><div>'+
      '<small>'+rankGlyph(rank)+QUALITY[rank][0]+'　·　'+label+'</small><b>'+slotTitle(state,slot,rank)+' <em>Lv.'+state.chronicle.armor[slot]+'</em></b></div>'
    fx.appendChild(card)
    const clear=penumbra(card.querySelector('figure'),{mode:'promotion',grade:rank,life:1.7,peak:RANK_BEAT[rank],onEnd:()=>card.remove()})
    upgrade=()=>{clear();card.remove()}
  }
  return {present,skip,temper,promote}
}
