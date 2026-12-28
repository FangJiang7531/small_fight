import {drawArt,burst,beam,oval,spark,ease,fade,TAU} from './geometry.js'

const edge=['','#50f584','#35d8ff','#c584ff','#ffc13e','#ff4b26','#91acff']
const paper='#fff7cc'
export const sealTint=rank=>edge[rank]
const point=(c,theta,r,h,k,color)=>{
  c.save()
  c.rotate(theta)
  c.translate(r,0)
  c.beginPath()
  c.moveTo(h,0);c.quadraticCurveTo(h*.23,-k*1.73,-h*.5,0)
  c.quadraticCurveTo(h*.23,k*1.5,h,0);c.fillStyle=color;c.fill()
  c.restore()
}
function leafs(c,p,e,t){
  const weight=Math.sin(Math.PI*t)
  for(const [i,u] of e.marks.entries()){
    if(i>31)break
    c.save();c.translate(u.x,p.y(u.y)-5)
    oval(c,0,0,19+9*t,7+3*t,'#39ffac25','#bdffa0',1.6)
    if(i<14){
      c.translate(0,-79*t)
      point(c,i+4*t,6,18,10,'#63ff61')
      point(c,i+4*t+.35,6,8,2,paper)
      spark(c,-8,12,3+2*weight,10, '#ffe98f')
    }
    c.restore()
  }
}
function swallows(c,e,t){
  c.scale(e.beat?-1:1,1)
  // 涟漪沿弯刃掠过，燕尾留在浪尖后。
  c.rotate(e.beat?-.22:.22)
  const lead=(1-(1-t)**1.4)*313-56
  for(let i=0;i<3;i++){
    c.save();c.translate(lead-i*24,i*14-20)
    c.beginPath();c.moveTo(0,0)
    c.bezierCurveTo(-43,-65+i*16,-145,-21,-265,i*7+21)
    c.bezierCurveTo(-74,-10,-48,-21+i*16,0,0)
    c.fillStyle=['#3dbaffb8','#87f3ff8c','#2194ff70'][i];c.fill()
    c.strokeStyle=i?'#96faff':'#efffff';c.lineWidth=i?1.6:3;c.stroke()
    c.restore()
  }
  c.translate(lead,-16)
  c.beginPath();c.moveTo(18,0);c.lineTo(-6,-6);c.lineTo(-34,-47)
  c.lineTo(-19,-4);c.lineTo(-47,2);c.lineTo(-20,7);c.lineTo(-46,29)
  c.lineTo(-7,8);c.lineTo(-3,16);c.closePath()
  c.fillStyle=paper;c.fill();c.strokeStyle='#29daff';c.lineWidth=2;c.stroke()
  burst(c,0,0,19,'#57e9ff')
}
function eclipse(c,t){
  c.scale(1,.78)
  const size=66+50*ease(t*2)
  oval(c,0,0,size,size,'#4a237236','#facaff',1.4)
  oval(c,0,0,size-11,size-11,null,'#a389fe',2.5)
  for(let i=0;i<12;i++){
    const a=TAU*i/12+t*.83
    point(c,a,size-6,i%3?9:15,i%3?3:5,i%3?'#f4b6ff':paper)
  }
  c.rotate(t*2.3)
  for(let i=0;i<2;i++){
    c.rotate(Math.PI)
    c.beginPath();c.arc(0,0,size-16,-1.49,1.49)
    c.bezierCurveTo(size*.7,size*.4,size*.7,-size*.4,size*.069,-size+16)
    c.fillStyle=i?'#ffddf8e6':'#b9defff0';c.fill()
    c.strokeStyle='#fff7ff';c.lineWidth=2;c.stroke()
  }
  burst(c,0,0,45,'#b352ff')
  spark(c,0,0,22,47,'#fff8fd')
}
function sunrise(c,y,t){
  const r=30*Math.sin(Math.PI*t)
  const g=c.createLinearGradient(-r-2,0,r+2,0)
  g.addColorStop(0,'#ff901900');g.addColorStop(.45,'#ffe863c7');g.addColorStop(.5,'#fffde5');g.addColorStop(1,'#ff901900')
  c.fillStyle=g;c.fillRect(-r,-y,r*2,1400)
  for(const side of [-1,1]){
    beam(c,side*47,-y,side*47,1020,'#ffce5280',3)
    for(let i=0;i<6;i++)spark(c,side*(11+(i*59)%63),220-(i*63+t*290)%414,5,15,'#fff6aa')
  }
  c.rotate(t*1.5);c.scale(.92,.92)
  oval(c,0,0,42,42,null,paper,3)
  for(let i=0;i<12;i++)point(c,i*TAU/12,52,i%2?14:34,9,i%2?'#ffcc4d':paper)
  burst(c,0,0,56,'#ffd153')
}
function talon(c,e,t){
  const q=1-ease(t*1.6)
  c.rotate([-.82,.66,-.19][e.beat])
  c.translate((e.beat-1)*23,-q*84)
  c.beginPath();c.moveTo(-4,-107)
  c.bezierCurveTo(11,-51,25,-12,-16,109)
  c.bezierCurveTo(-12,62,-9,18,-17,-4)
  c.lineTo(-13,0);c.quadraticCurveTo(-13,-52,-4,-107)
  c.closePath();c.fillStyle='#8a1426bf';c.fill()
  c.lineJoin='round';c.strokeStyle='#ff5e21';c.lineWidth=6;c.stroke()
  c.strokeStyle='#ffe07e';c.lineWidth=2.5;c.stroke()
  spark(c,1,7,12,82,paper)
  burst(c,-8,t*117-43,26,'#ff4219')
  for(let i=0;i<7;i++)point(c,i*2.64,30+t*58,6,3,i%2?paper:'#ffaf22')
}
function zodiac(c,rank,t,e,p,x,y){
  const r=46+70*ease(t*2.3)
  c.save();c.rotate(t*1.54)
  drawArt(c,'halo'+rank,0,0,r*2.28)
  oval(c,0,0,r*.66,r*.66,'#485ad034','#f8edff',1.8)
  c.beginPath()
  for(let i=0;i<=7;i++){
    const a=TAU*i*3/7
    const x=Math.cos(a)*r*.74,y=Math.sin(a)*r*.74
    i?c.lineTo(x,y):c.moveTo(x,y)
  }
  c.strokeStyle='#ffe6a3';c.lineWidth=2;c.stroke()
  c.restore()
  const f=ease(t*2.1)
  for(const [i,u] of e.marks.entries()){
    const a=i*TAU/7+t*.42
    const u0=r*Math.cos(a)*.69,v0=r*Math.sin(a)*.69
    const u1=(u.x-x-u0)*f+u0,v1=(p.y(u.y)-y-19-v0)*f+v0
    beam(c,u0,v0,u1,v1,'#95ceff9a',7)
    beam(c,u0,v0,u1,v1,paper,1.8)
    burst(c,u1,v1,17,'#84aeff');spark(c,u1,v1,11,21,paper)
  }
  burst(c,0,0,41,'#9cbbff')
  spark(c,0,0,21,57,paper)
}

export function paintSeal(c,p,e,t,low){
  const x=e.rank===6?Math.max(95,Math.min(325,e.x)):e.x,y=p.y(e.y)-18
  const rank=e.rank
  c.globalAlpha=fade((1-t)*2.45)
  if(low){
    // 减弱动态仍保留装备轮廓、作用点和静态名称，取消震屏、旋转与光柱。
    drawArt(c,e.pic,x,y-27,39)
    for(const m of e.marks)oval(c,m.x,p.y(m.y),15,6,null,edge[rank],2)
    return
  }
  if(rank===1){leafs(c,p,e,t);return}
  c.translate(x,y)
  if(rank>1){
    const r=rank===5?73:rank===6?174:142
    const g=c.createRadialGradient(0,0,0,0,0,r)
    g.addColorStop(0,'#25144131');g.addColorStop(.65,'#160b3c65');g.addColorStop(1,'#190b4c00')
    c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r)
  }
  if(rank===2)swallows(c,e,t)
  if(rank===3)eclipse(c,t)
  if(rank===4)sunrise(c,y,t)
  if(rank===5)talon(c,e,t)
  if(rank===6)zodiac(c,rank,t,e,p,x,y)
}
