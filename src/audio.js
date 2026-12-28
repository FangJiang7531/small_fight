import {asset} from './ui.js'

// 使用本地短音效与城镇、战斗、巡空三首循环曲。HTMLAudio 同时支持 file://、单文件版和网页端。
export function createAudio(prefs){
  const music={},cache={},last={}
  let started=false,scene='town',generation=0
  function track(id){
    if(music[id])return music[id]
    const a=new Audio(asset(id,true))
    a.loop=true;a.preload='auto';a.volume=0
    music[id]=a
    return a
  }
  function sound(id,gain=1){
    const p=prefs(),now=performance.now()
    if(document.hidden||p.muted||p.sound===0||(now-(last[id]??-1000))<({hit:110,magic:490,gather:82,click:68}[id]||100))return
    last[id]=now
    const pool=cache[id]??=[]
    let el=pool.find(a=>a.paused||a.ended)
    if(!el&&pool.length<3){
      el=new Audio(asset(id,true));pool.push(el)
    }
    if(!el)return
    el.volume=p.sound*gain*({tide:.85,lunar:.90,corona:.8,fury:.8,astral:.76,folio:.78,celestial:.74,delivery:.90,companion:.74,temper:.68,magic:.42,hit:.38,click:.74,win:.82,lose:.84,gather:.52}[id]??.86)
    el.currentTime=0
    el.play().catch(()=>{})
    return el
  }
  function sync(ms=0){
    if(!started)return
    const p=prefs(),v=++generation,quiet=p.muted||p.music===0||document.hidden
    const current=track(scene)
    if(!quiet&&current.paused)current.play().catch(()=>{})
    const t0=performance.now()
    const before=Object.values(music).map(a=>[a,a.volume])
    const step=()=>{
      if(v!==generation)return
      const f=ms?Math.min(1,(performance.now()-t0)/ms):1
      for(const [el,old] of before){
        const to=el===current&&!quiet?p.music:0
        el.volume=Math.max(0,Math.min(1,old+(to-old)*f))
        if(f>=1&&!to)el.pause()
      }
      if(f<1)requestAnimationFrame(step)
    }
    step()
    if(p.muted||document.hidden)for(const pool of Object.values(cache))for(const el of pool)el.pause()
  }
  function unlock(){
    if(!started||(!prefs().muted&&prefs().music>0&&music[scene]?.paused)){
      started=true;sync(260)
    }
  }
  document.addEventListener('visibilitychange',()=>sync(document.hidden?0:350))
  document.addEventListener('pointerdown',unlock,{capture:true,passive:true})
  document.addEventListener('keydown',unlock,{capture:true})
  return {sound,sync,play(id){scene=id;sync(520)}}
}
