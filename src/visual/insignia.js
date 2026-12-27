// 前线、驿站和图鉴的短时演出。只消费时间和尺寸，永不改变奖励或战斗数据。
import {rankMotion} from './rank-motion.js'
const tau=2*Math.PI
const color=[
  ['#a7d7ed','#d7eceb'],['#60edb7','#dbffd9'],['#5ed7ff','#abf3ff'],['#d999ff','#f7deff'],
  ['#ffae33','#fff9ae'],['#ff496b','#ffe3b2'],['#84defd','#ffe3a4']
]
const clamp=n=>Math.max(0,Math.min(1,n))
function star(c,x,y,r,rotation,tint){
  c.save()
  c.translate(x,y);c.rotate(rotation)
  c.fillStyle=tint;c.beginPath()
  for(let i=0;i<8;i++){
    const a=i*tau/8,k=i%2?r*.26:r
    c.lineTo(k*Math.cos(a),k*Math.sin(a)*1.32)
  }
  c.closePath();c.fill();c.restore()
}
function orbits(c,t,r,shade,sky){
  c.save()
  c.strokeStyle=shade;c.lineWidth=1
  c.rotate(t*.41-.68)
  for(const scale of [1,.96,.8]){
    c.beginPath()
    c.arc(0,0,r*scale,0,tau)
    c.stroke()
  }
  const count=sky?48:24
  for(let i=0;i<count;i++){
    c.rotate(tau/count)
    c.beginPath();c.moveTo(r*.81,0);c.lineTo(r*(i%4?.86:.946),0);c.stroke()
    if(i%(count/8)===0)star(c,r*.98,0,r*.05,0,shade)
  }
  if(sky){
    c.rotate(-.92*t)
    c.lineWidth=.8
    for(let side=0;side<2;side++){
      c.beginPath()
      for(let i=0;i<=8;i++)c.lineTo(Math.cos(i*tau*3/8)*r*.78,Math.sin(i*tau*3/8)*r*.78)
      c.stroke();c.rotate(tau/16)
    }
  }
  c.restore()
}
// 物理运动按秒计算。预制粒子只在本次演出分配，落纸与火星采用不同的抛物线。
export function penumbra(host,{grade=2,mode='folio',peak=.4,life=1.64,onFrame,onEnd}={}){
  const canvas=document.createElement('canvas')
  canvas.className='insignia';canvas.setAttribute('aria-hidden','true')
  const c=canvas.getContext('2d')
  if(!c){onEnd?.();return ()=>{}}
  const density=Math.min(2,devicePixelRatio||1)
  const w=host.clientWidth,h=host.clientHeight
  if(!w||!h){onEnd?.();return ()=>{}}
  canvas.width=Math.ceil(w*density);canvas.height=Math.ceil(h*density)
  c.scale(density,density)
  host.appendChild(canvas)
  const [main,bright]=color[grade]||color[2]
  const sky=grade===6,hammer=mode==='temper',post=mode==='delivery'
  const size=Math.min(w,h),r=size*(hammer?.46:mode==='regalia'?.37:.445)
  const particles=Array.from({length:hammer?19:24+grade*5},(_,i)=>{
    const a=(i+.5)*2.39996
    const speed=(.59+Math.random()*.85)*size
    return {vx:speed*Math.cos(a)*(hammer?.74:1),vy:speed*(Math.sin(a)-.54),spin:a,rad:(1.3+Math.random()*2.4)*(hammer?.78:1),
      t:Math.random()*.127,max:(.38+Math.random()*.54)*(hammer?.65:sky?1.55:1),shade:[main,bright,'#ffffef',sky?'#c5aaff':bright][i%4]}
  })
  let start=performance.now(),id,done=false
  function close(){
    if(done)return
    done=true;cancelAnimationFrame(id);canvas.remove()
    onEnd?.()
  }
  const draw=now=>{
    const t=Math.max(0,(now-start)/1000),dt=t-peak
    if(!host.isConnected||document.hidden||t>=life){close();return}
    onFrame?.(t)
    c.clearRect(0,0,w,h)
    c.save();c.translate(w/2,h*(post?.48:mode==='regalia'?.409:.46))
    const approach=clamp(t/peak)
    if(!hammer||life>.8)rankMotion(c,grade,t,peak,life,r)
    if(!hammer){
      c.globalAlpha=(.12+.67*approach)*clamp(1-dt/(sky?1.34:.68))
      if(sky||mode==='delivery'||grade<=1)orbits(c,t,r*(1.22-.24*approach+.11*Math.max(dt,0)),bright,sky)
      if(dt<0){
        for(let i=0;i<7;i++){
          const a=i*tau/7+approach*1.5,d=(1-approach)*r
          star(c,d*Math.cos(a),d*Math.sin(a),2+approach*4,a,i%2?main:bright)
        }
      }
    }
    if(dt>=-.075){
      const q=clamp(1-Math.abs(dt)*2.05)
      if(q>0){
        const flare=c.createRadialGradient(0,0,0,0,0,r)
        flare.addColorStop(0,'#fffff0');flare.addColorStop(.28,bright+'bd');flare.addColorStop(1,main+'00')
        c.globalAlpha=q*(hammer?.68:.82);c.fillStyle=flare
        c.fillRect(-r,-r,r*2,r*2)
        c.strokeStyle=bright;c.lineWidth=1.4;c.beginPath();c.arc(0,0,(1-q*q)*r,0,tau);c.stroke()
        c.globalAlpha=q*q*.86;star(c,0,0,q*r*.45,t*.35,'#fff7d5')
      }
      const fall=size*(hammer?2.85:sky?.43:1.31)
      for(const p of particles){
        const age=dt-p.t,u=age/p.max
        if(u<0||u>1)continue
        const x=p.vx*age,y=p.vy*age+fall*age*age
        c.globalAlpha=clamp((1-u)*2)
        if(hammer){
          c.strokeStyle=p.shade;c.lineWidth=p.rad*.62
          c.beginPath();c.moveTo(x,y);c.lineTo(x-p.vx*.035,y-(p.vy+fall*age*2)*.035);c.stroke()
        }else if(post){
          c.save();c.translate(x,y);c.rotate(p.spin+age*5)
          c.fillStyle=p.shade;c.fillRect(-p.rad,-p.rad/2,p.rad*2.6,p.rad*Math.cos(p.spin+age*14));c.restore()
        }else star(c,x,y,p.rad*(1-u*.58),p.spin+age*2,p.shade)
      }
    }
    if(!hammer&&dt>.12){
      for(let i=0;i<(sky?16:8);i++){
        const u=(dt-.14-i*.068)/.55
        if(u<0||u>1)continue
        const a=i*2.4+t*.33
        c.globalAlpha=Math.sin(u*Math.PI)*.93
        star(c,Math.cos(a)*r*.95,Math.sin(a)*r*.96,4+5*Math.sin(Math.PI*u),a,bright)
      }
    }
    c.restore()
    id=requestAnimationFrame(draw)
  }
  id=requestAnimationFrame(draw)
  return close
}
