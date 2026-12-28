import {asset} from '../ui.js'
import {clamp} from '../world.js'
import {FIELD} from '../battle.js'

export const TAU=Math.PI*2
export const linear=(x,y,t)=>x+(y-x)*t
export const fade=(t)=>clamp(t,0,1)
export const ease=t=>1-(1-fade(t))**3

const textures=new Map()
export function texture(id){
  let image=textures.get(id)
  if(image)return image
  image=new Image()
  image.decoding='async'
  image.src=asset(id)
  textures.set(id,image)
  return image
}
export function preload(battle){
  const pics=new Set([...battle.units.map(u=>u.pic),battle.field])
  if(battle.seal){pics.add(battle.seal.pic);if(battle.seal.rank===6)pics.add('halo6')}
  if(battle.portal)for(const k of ['ice','flame','cre7'])pics.add(k)
  if(!battle.pvp){
    for(const i of battle.spec.foes)pics.add('m'+i)
    if(battle.spec.boss)pics.add('m'+battle.spec.leader)
  }
  return Promise.all([...pics].map(id=>texture(id).decode().catch(()=>{})))
}

// 保持人物比例不变。把地面坐标投影到 HUD 与技能盘之间，镜头变更时重新对齐触点。
export class Projection{
  constructor(canvas){
    this.canvas=canvas
    this.ctx=canvas.getContext('2d',{alpha:true})
  }
  resize(header,deck){
    const rect=this.canvas.getBoundingClientRect()
    if(rect.width<=0||rect.height<=0)return
    this.width=FIELD.w
    this.height=FIELD.w*rect.height/rect.width
    const px=this.width/rect.width
    const dpi=Math.min(2.2,Math.max(1,window.devicePixelRatio||1))
    this.canvas.width=Math.round(rect.width*dpi)
    this.canvas.height=Math.round(rect.height*dpi)
    this.ctx.setTransform(this.canvas.width/this.width,0,0,this.canvas.height/this.height,0,0)
    this.ctx.imageSmoothingQuality='medium'
    this.deck=(deck.getBoundingClientRect().top-rect.top)*px
    this.head=(header.getBoundingClientRect().bottom-rect.top)*px
    this.scale=clamp(this.height/790,.79,1.04)
    this.top=this.head+59*this.scale
    this.maxY=this.deck-15*this.scale
    this.factor=(this.maxY-this.top)/(FIELD.bottom-FIELD.top)
  }
  y(v){return this.top+(v-FIELD.top)*this.factor}
  world(clientX,clientY){
    const r=this.canvas.getBoundingClientRect()
    return {x:(clientX-r.left)*this.width/r.width,y:FIELD.top+((clientY-r.top)*this.height/r.height-this.top)/this.factor}
  }
}
export function drawArt(c,id,x,y,w,h=w){
  const art=texture(id)
  if(!art.complete||!art.naturalWidth)return
  const scale=Math.min(w/art.naturalWidth,h/art.naturalHeight)
  const aw=scale*art.naturalWidth,ah=scale*art.naturalHeight
  c.drawImage(art,x-aw/2,y-ah/2,aw,ah)
}
export function oval(c,x,y,rx,ry,fill,stroke,thickness=1.5){
  c.beginPath();c.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,TAU)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=thickness;c.stroke()}
}
export function round(c,x,y,w,h,r,fill,stroke,thickness=1){
  if(w<=0||h<=0)return
  r=Math.min(w/2,h/2,r)
  c.beginPath()
  c.moveTo(x+r,y)
  c.arcTo(x+w,y,x+w,y+h,r)
  c.arcTo(x+w,y+h,x,y+h,r)
  c.arcTo(x,y+h,x,y,r)
  c.arcTo(x,y,x+w,y,r)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=thickness;c.stroke()}
}
export function beam(c,x,y,a,b,color,width){
  c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
export function spark(c,x,y,rx,ry,color){
  c.beginPath()
  c.moveTo(x,y-ry)
  c.quadraticCurveTo(x+rx*.14,y-ry*.14,x+rx,y)
  c.quadraticCurveTo(x+rx*.14,y+ry*.14,x,y+ry)
  c.quadraticCurveTo(x-rx*.14,y+ry*.14,x-rx,y)
  c.quadraticCurveTo(x-rx*.14,y-ry*.14,x,y-ry)
  c.fillStyle=color;c.fill()
}
export function burst(c,x,y,r,color){
  if(r<.2)return
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'#fffde6');g.addColorStop(.28,color+'de');g.addColorStop(1,color+'00')
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
export function outlinedText(c,t,x,y,size,color='#fff4b1',edge='#421f14',weight=950){
  c.font=Math.min(800,weight)+' '+size+'px Arial,"Microsoft YaHei",sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  c.lineWidth=Math.max(1.55,size*.155)
  c.strokeStyle=edge;c.strokeText(t,x,y+.65)
  c.fillStyle=color;c.fillText(t,x,y)
}
export function bolt(c,x1,y1,x2,y2,seed,color,scale=1){
  // 同一条折线画亮边与内芯，两帧换一次形状。
  const dx=x2-x1,dy=y2-y1,r=Math.max(1,Math.hypot(dx,dy))
  const step=clamp(Math.round(r/20),4,18)
  c.lineJoin='round';c.beginPath();c.moveTo(x1,y1)
  for(let i=1;i<step;i++){
    const k=i/step,off=Math.sin(i*57.11+seed*8.1)*Math.min(r*.18,17)
    c.lineTo(x1+dx*k+off*dy/r,y1+dy*k-off*dx/r)
  }
  c.lineTo(x2,y2)
  c.lineWidth=7*scale;c.strokeStyle=color;c.stroke()
  c.lineWidth=2*scale;c.strokeStyle='#fffce5';c.stroke()
}
