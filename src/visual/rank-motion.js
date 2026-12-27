// 各品质的图形使用 100 单位半径的局部坐标，跟随容器缩放。
// 每帧只变换笔画和粒子，插画本身不拉伸。预览、开册与升阶共用时间轴。
const turn=Math.PI*2
const sat=x=>Math.max(0,Math.min(1,x))
const out=x=>1-(1-sat(x))**3
function line(c,x1,y1,x2,y2,width,tint){
  c.strokeStyle=tint;c.lineWidth=width;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()
}
function bead(c,x,y,r,tint){
  c.fillStyle=tint;c.beginPath();c.arc(x,y,r,0,turn);c.fill()
}
function kite(c,x,y,w,h,tint){
  c.fillStyle=tint;c.beginPath();c.moveTo(x,y-h);c.lineTo(x+w,y);c.lineTo(x,y+h);c.lineTo(x-w,y);c.closePath();c.fill()
}
function frond(c,t){
  for(let i=0;i<13;i++){
    const a=i*2.4+1.52*t,r=28+(i%4)*19+t*15
    c.save();c.translate(Math.sin(a)*r,Math.cos(a)*r-t*31);c.rotate(a+t*4)
    c.fillStyle=i%2?'#affc75':'#fff3a6'
    c.beginPath();c.moveTo(-1,-8);c.quadraticCurveTo(6,0,0,8);c.quadraticCurveTo(-6,1,-1,-8);c.fill()
    line(c,0,-4,0,7,.74,'#518844');c.restore()
  }
}
function tide(c,t,dt){
  // 贴地荡开的涟漪和切向抛出的燕羽。
  for(let i=0;i<3;i++){
    const a=sat((dt+.19-i*.094)/.82)
    if(!a||a>=1)continue
    c.save()
    c.globalAlpha*=Math.sin(Math.PI*a)
    c.beginPath();c.ellipse(0,32+14*a,107*out(a),34*out(a),-.08+i*.06,0,turn)
    c.lineWidth=3*(1-a)+.7;c.strokeStyle=i===1?'#6bf1ff':'#e1ffff';c.stroke();c.restore()
  }
  for(let side of [-1,1])for(let i=0;i<6;i++){
    const u=(t+i*.065)%1.27
    c.save();c.scale(side,1)
    c.translate(24+out(u)*76+i*2,48-207*u+140*u*u-10*i)
    c.rotate(-.18+.21*i+.37*Math.sin(6*t+i))
    c.fillStyle=i%2?'#dcfeff':'#74dcff'
    c.beginPath();c.moveTo(-1,12);c.bezierCurveTo(-1,4,-7,-5,2,-14)
    c.quadraticCurveTo(5,-4,2,0);c.lineTo(4,-1);c.quadraticCurveTo(4,4,-1,12);c.fill()
    line(c,-1,13,1,-7,.8,'#37a1ca');c.restore()
  }
}
function moon(c,t,dt){
  // 双月逆向错位，珠链在交点依次点亮。
  for(let i=0;i<2;i++){
    const k=i?-1:1
    c.save();c.rotate(k*(1.64*t+.66)+i*Math.PI);c.scale(1,i?.82:1)
    const radius=61+out(dt+.33)*37,wide=i?6:10
    c.fillStyle=i?'#ce9eff':'#fff0ff'
    c.beginPath();c.arc(0,0,radius,-1.21,1.21)
    c.quadraticCurveTo(radius*1.54-wide*2,0,radius*Math.cos(1.21),-radius*Math.sin(1.21));c.fill()
    c.strokeStyle='#efa6ff';c.beginPath();c.arc(0,0,radius+5,-1,1);c.lineWidth=.86;c.stroke()
    for(let j=-4;j<=4;j++){
      const a=j*.24
      const x=Math.cos(a)*(radius+5),y=Math.sin(a)*(radius+5)
      const z=1+Math.sin(10*t+j)
      if(j%2)bead(c,x,y,1+z*.71,'#fffaff')
      else kite(c,x,y,1.9+z,3+z*2,i?'#f7e7ff':'#e3b2ff')
    }
    c.restore()
  }
}
function sun(c,t,dt){
  c.save();c.rotate(t*.35)
  const wave=out(dt+.23)
  for(let i=0;i<24;i++){
    c.rotate(turn/24)
    const h=78+wave*(i%2?20:41)+5*Math.sin(t*7+i)
    const w=i%2?2.8:5.2
    c.beginPath();c.moveTo(0,-h);c.lineTo(w,-63);c.lineTo(-w,-63);c.closePath()
    c.fillStyle=i%2?'#ffb535b3':'#ffe692ee';c.fill()
    line(c,0,-h+4,0,-67,1.2,'#fff9e5')
  }
  c.restore()
  // 两翼在第二声号角处打开。
  for(let side of [-1,1])for(let i=0;i<7;i++){
    const u=sat((dt+.05-i*.043)*2.5)
    c.save();c.scale(side,1)
    c.translate(34+8*i,39-i*4);c.rotate(-.28-i*.16+out(u)*1.18)
    c.fillStyle=i%2?'#fff7c6e3':'#f9c861'
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(3,-20*u,9,-43*u);c.quadraticCurveTo(15,-15*u,0,0);c.fill();c.restore()
  }
}
function fire(c,t,dt){
  // 两侧逆风火舌和三道有间隔的斜爪痕。
  for(let side of [-1,1])for(let i=0;i<9;i++){
    const phase=i*1.6+11*t
    c.save();c.scale(side,1)
    c.translate(48+i*6,66-i*7+12*Math.sin(phase*.48))
    c.rotate(.08*(i-3))
    const len=17+9*Math.sin(phase)+out(dt+.3)*34
    for(let j=0;j<3;j++){
      const h=len*(1-j*.23),w=14-j*3
      c.fillStyle=['#ad173aac','#ff492dea','#ffdd6a'][j]
      c.beginPath();c.moveTo(0,12);c.bezierCurveTo(-w,0,w*.42,-h*.52,-.43*w+11*Math.sin(phase),-h)
      c.bezierCurveTo(w*.2,-.71*h,w*1.21,-.21*h,0,12);c.fill()
    }
    c.restore()
  }
  for(let i=0;i<3;i++){
    const u=sat((dt+.26-.095*i)*2.1)
    if(!u||u>=1)continue
    c.save();c.globalAlpha*=Math.sin(u*Math.PI)
    c.translate((i-1)*25,(i-1)*17);c.rotate(.75)
    const y=-116+231*out(u*1.75)
    for(const [width,tint] of [[11,'#f82e23'],[5.6,'#ffad3b'],[2.1,'#fff4bf']]){
      c.fillStyle=tint;c.beginPath();c.moveTo(0,-116);c.quadraticCurveTo(-width*2,-16,0,y)
      c.quadraticCurveTo(.86*width,-35,0,-116);c.fill()
    }
    c.restore()
  }
}
function atlas(c,t,dt){
  for(let i=0;i<2;i++){
    const a=t*(i?-.64:.64)+i*1.65
    c.save();c.rotate(a);c.scale(1,.42+.1*Math.cos(a))
    c.strokeStyle=i?'#ffe28c':'#95fff7';c.lineWidth=1.5;c.beginPath();c.arc(0,0,111,0,turn);c.stroke()
    const b=t*4.8+i*Math.PI
    for(let j=0;j<9;j++)bead(c,111*Math.cos(b-.04*j),111*Math.sin(b-.04*j),4.3-j*.43,j?'#fafddf9c':'#fffff7')
    c.restore()
  }
  c.save()
  c.rotate(t*.17)
  for(let i=0;i<12;i++){
    const a=turn*i/12,v=turn*((i+5)%12)/12,u=sat((dt+.49-i*.047)*4)
    if(!u)continue
    const x=92*Math.cos(a),y=92*Math.sin(a)
    c.save();c.globalAlpha*=.5*sat(1-(dt-.1)*2)
    line(c,x,y,x+(92*Math.cos(v)-x)*u,y+(92*Math.sin(v)-y)*u,.9,'#ffe9bf')
    c.restore()
    const flicker=i%3===0?2.5:1.2,size=2+flicker*(1+Math.cos(9*t+i))
    kite(c,x,y,size,size*1.55,i%2?'#fff5b4':'#abedff')
    kite(c,x,y,size*1.3,size*.43,'#ffffff')
  }
  c.restore()
}
const layers=[null,frond,tide,moon,sun,fire,atlas]
export function rankMotion(c,rank,t,peak,life,r){
  if(!layers[rank])return
  const alpha=sat(t/.11)*sat((life-t)/.5)*sat((peak+(rank===6?2:1.3)-t)/.53)
  if(alpha<=.01)return
  c.save();c.scale(r/100,r/100)
  c.globalAlpha=alpha*.9
  layers[rank](c,t,t-peak)
  c.restore()
}
