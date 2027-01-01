import {asset} from '../ui.js'
import {GUNS,QUARTERS,rangeOf,progressAt} from './book.js'
import {MISSILE_RANGE} from './battle.js'

const PI=Math.PI,TAU=2*PI,TAU3=TAU/3
function ink(c,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function fill(c,color){c.fillStyle=color;c.fill()}
function disk(c,x,y,w,h,color,stroke,width=1){
  c.beginPath();c.ellipse(x,y,w,h,0,0,TAU)
  if(color)fill(c,color)
  if(stroke)ink(c,stroke,width)
}
function line(c,x,y,x1,y1,color,width){
  c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);ink(c,color,width)
}
function label(c,text,x,y,size,tint,bg='#362028'){
  c.textAlign='center';c.textBaseline='middle';c.font='bold '+size+'px system-ui, sans-serif'
  c.lineJoin='round';c.lineWidth=3;c.strokeStyle=bg;c.strokeText(text,x,y)
  c.fillStyle=tint;c.fillText(text,x,y)
}
function sparkle(c,x,y,r,color){
  c.beginPath()
  c.moveTo(x,y-r);c.lineTo(x+.23*r,y-.18*r);c.lineTo(x+r*.71,y);c.lineTo(x+.23*r,y+.18*r)
  c.lineTo(x,y+r);c.lineTo(x-.23*r,y+.18*r);c.lineTo(x-r*.71,y);c.lineTo(x-.23*r,y-.18*r)
  c.closePath();fill(c,color)
}
function glow(c,x,y,r,color){
  const gradient=c.createRadialGradient(x,y,0,x,y,r)
  gradient.addColorStop(0,color);gradient.addColorStop(1,color.slice(0,7)+'00')
  disk(c,x,y,r,r,gradient)
}
function stamp(c,s,x,y,w,h){
  if(!s?.complete||!s.naturalWidth)return
  const f=Math.min(w/s.naturalWidth,h/s.naturalHeight)
  const sw=s.naturalWidth*f,sh=s.naturalHeight*f
  c.drawImage(s,x-sw*.5,y-sh,sw,sh)
}
function setup(canvas,scale){
  canvas.width=Math.round(360*scale);canvas.height=Math.round(450*scale)
  const c=canvas.getContext('2d',{alpha:false})
  c.scale(scale,scale);c.lineJoin='round';c.lineCap='round'
  return c
}
function track(c,line){
  c.beginPath()
  for(const [x,y] of line.pts)c.lineTo(x,y)
}
function baseLayer(c,b,sprites,map){
  c.fillStyle=['#87a641','#a7cae6','#6a4142'][b.m.zone];c.fillRect(0,0,360,450)
  const field=sprites[map.art]
  if(field?.complete&&field.naturalWidth)c.drawImage(field,0,0,360,450)
  const [edge,clay,sand,glint]=map.road
  c.save()
  for(const [n,color] of [[33,'#231b2838'],[30,edge],[28,clay],[24,sand]]){
    for(const lane of b.lines){track(c,lane);ink(c,color,n)}
  }
  // 固定纹理种子，缩放和切换画质时道路接缝保持一致。
  let seed=1107
  const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  for(const lane of b.lines){
    for(let d=7;d<(lane.merge??lane.total);d+=12+rnd()*6){
      const p=progressAt(lane,d)
      c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(p.dy,p.dx))
      for(const side of [-1,1]){
        const x=rnd()*7-3,y=side*(7+rnd()*3)
        disk(c,x,y,1.5+rnd()*2,1.2,clay+'85')
        line(c,x-2,y-1,x+1,y-1,glint,1.2)
        if(rnd()>.55){
          const x=rnd()*18-7,y=side*(15+rnd()*3)
          disk(c,x,y,2.1+rnd()*1.7,1.5,edge+'88')
          disk(c,x,y-1,2.1,1.2,glint+'b0')
        }
      }
      if(rnd()>.3){
        c.fillStyle=glint+'64';c.fillRect(-4,-4,8,8)
        line(c,-5,-4,-5,3,clay+'77',1.2)
      }
      c.restore()
    }
  }
  c.restore()
  const shade=c.createLinearGradient(0,0,0,450)
  shade.addColorStop(0,'#19213644');shade.addColorStop(.09,'#1a263300');shade.addColorStop(.91,'#1a263300');shade.addColorStop(1,'#1b203755')
  c.fillStyle=shade;c.fillRect(0,0,360,450)
  for(const road of b.lines){
    const p=progressAt(road,17)
    c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(p.dy,p.dx))
    c.beginPath();c.moveTo(-11,-12);c.lineTo(4,-12);c.lineTo(15,0);c.lineTo(4,12);c.lineTo(-11,12);c.closePath()
    fill(c,'#b1382b');ink(c,'#682932',3);ink(c,'#ffb562',1.5)
    for(const x of [-6,0]){c.beginPath();c.moveTo(x,-5);c.lineTo(x+5,0);c.lineTo(x,5);ink(c,'#fff2be',2.5)}
    c.restore()
  }
  const end=progressAt(b.lines[0],Infinity)
  disk(c,end.x,446,27,7,'#15334088')
  stamp(c,sprites.city,end.x,462,66,66)
  stamp(c,sprites.rally,end.x+15,427,24,24)
}

function pulseRoads(c,b,time){
  for(const road of b.lines){
    const end=road.merge??road.total-45
    for(let d=39+(time*30)%97;d<end;d+=97){
      const p=progressAt(road,d)
      c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(p.dy,p.dx))
      c.beginPath();c.moveTo(-3,-4);c.lineTo(2,0);c.lineTo(-3,4)
      ink(c,'#58311d78',4);ink(c,'#fffbd2',2.2)
      c.restore()
    }
  }
}
function plinth(c,p,occupied,chosen,t){
  c.save();c.translate(p.x,p.y)
  disk(c,0,6,23,17,'#23152840')
  disk(c,0,3,20,16,'#584538','#3c2a22',1.5)
  for(const x of [-14,-6,6,14])line(c,x,9,x,16-Math.abs(x)*.18,'#baa582',2.8)
  disk(c,0,-2,20,16,chosen?'#b87531':'#675c50',chosen?'#fff9a8':'#fff0c4',1.9)
  disk(c,0,-2,16.6,12.8,chosen?'#ffdb6a':'#b4a189',chosen?'#ffd464':'#342324',1)
  if(!occupied){
    for(const offset of [0,PI*.5]){
      c.save();c.translate(0,-2);c.rotate(offset);line(c,-7,0,7,0,chosen?'#754718':'#5c4334',5);c.restore()
    }
    if(!chosen){
      line(c,-6,-2,6,-2,'#fff3dc',3);line(c,0,-8,0,4,'#fff3dc',3)
    }
  }
  if(chosen){
    c.rotate(t*.65)
    for(let j=0;j<3;j++){
      c.beginPath();c.arc(0,0,24.8,j*TAU3,j*TAU3+1.48)
      ink(c,'#7b4f27',4);ink(c,'#fff4a1',2.4)
      sparkle(c,24.8*Math.cos(j*TAU3),24.8*Math.sin(j*TAU3),4,'#fffbc8')
    }
  }
  c.restore()
}
function structure(c,p,g,sprite,time){
  const tint=GUNS[g.kind].color,n=g.level
  const y=p.y+7-Math.max(0,g.sparks*11)
  disk(c,p.x,p.y,22,10,'#392533ab')
  if(n===3)glow(c,p.x,p.y-23,33,tint+'a6')
  stamp(c,sprite,p.x,y,45+4*n,49+5*n)
  if(n===3){
    const x=p.x+Math.sin(time*2.1)*17,y=p.y-19-Math.cos(time*2.3)*15
    sparkle(c,x,y,6,tint);sparkle(c,x,y,3,'#fff')
  }
  if(g.sparks>0){
    glow(c,p.x,p.y-27,12+g.sparks*75,tint)
    sparkle(c,p.x,p.y-27,5+g.sparks*50,'#fffde3')
  }
  const len=(n-1)*4
  line(c,p.x-len,p.y+11,p.x+len+.01,p.y+11,'#482b24',10)
  for(let j=0;j<n;j++){
    const x=p.x-len+j*8
    c.beginPath();c.moveTo(x-3.5,p.y+11);c.lineTo(x,p.y+7.4);c.lineTo(x+3.5,p.y+11);c.lineTo(x,p.y+14.6);c.closePath()
    fill(c,n===3?tint:'#ffde7d')
  }
}
function enemy(c,e,pic,time){
  const size=e.boss?54:e.weight>=3?34:29
  const x=e.x,y=e.y
  const bob=e.frozen>0?0:Math.sin(time*(e.air?6:10)+e.seq*2)
  disk(c,x,y+3,size*.37,size*.13,'#391d2d77')
  const base=y+7-(e.air?10:1)+bob*(e.air?3:1.6)
  if(e.slow>0)disk(c,x,y,size*.46,size*.2,'#82eafa88','#beefff',1.3)
  c.save();c.translate(x,base)
  if(e.dx>0)c.scale(-1,1)
  if(e.hit>0)c.rotate(-e.hit)
  stamp(c,pic,0,0,size,size)
  c.restore()
  if(e.hit>0)glow(c,x,base-size*.4,size*.42,'#fff8c1b0')
  if(e.fire>0)for(let i=-1;i<=1;i++)sparkle(c,x+i*5,base-6,7+4*Math.sin(time*8+i),'#ff9f3d')
  if(e.frozen>0)disk(c,x,base-size*.43,size*.47,size*.46,'#79d7f780','#eeffff',1.6)
  const w=e.boss?46:23,h=e.boss?5:3
  const top=Math.max(4,base-size-3)
  c.fillStyle='#361e24';c.fillRect(x-w/2-1,top-1,w+2,h+2)
  c.fillStyle=e.mark>0?'#ee99ff':e.boss?'#ff942e':'#ff5f58';c.fillRect(x-w/2,top,w*e.hp/e.max,h)
  if(e.air)label(c,'↑',x-w/2-4,top,11,'#fff294')
}
function missile(c,shot,clock){
  const {kind,arrive,target}=shot
  if(kind===4){
    const remain=(arrive-clock)/.16,x=shot.x+52*remain,y=shot.y-132*remain
    disk(c,shot.x,shot.y,MISSILE_RANGE,MISSILE_RANGE,'#ff954b49','#fff9c8',2)
    line(c,x,y,x+37,y-94,'#ff744598',16)
    line(c,x,y,x+23,y-58,'#ffd486',8);glow(c,x,y,25,'#ffad54');disk(c,x,y,9,9,'#ffefab','#fffdd8',2)
    return
  }
  const p=1-Math.max(0,(arrive-clock)/shot.span),vx=target.x-shot.from.x,vy=target.y-shot.from.y+19
  const x=shot.from.x+vx*p,y=shot.from.y-27+vy*p-(kind===1?30:10)*Math.sin(PI*p)
  const tint=GUNS[kind].color
  line(c,x,y,x-vx*.2,y-vy*.2,tint+'b0',kind===0?3:6)
  if(kind===0)line(c,x,y,x-vx*.15,y-vy*.15,'#fffedd',1.6)
  else{
    glow(c,x,y,12,tint)
    disk(c,x,y,4.9,4.9,kind===1?'#5c2718':'#eefeff',tint,2)
  }
}

function lightning(c,{from,chain},v){
  let x=from.x,y=from.y-27
  c.beginPath();c.moveTo(x,y)
  for(const e of chain){
    const tx=e.x,ty=e.y-9
    for(let i=1;i<7;i++){
      const zig=i%2===1?-4:4
      c.lineTo(x+(tx-x)*i/7+zig*Math.cos(i*7+v*9),y+(ty-y)*i/7+zig)
    }
    c.lineTo(tx,ty);x=tx;y=ty
  }
  ink(c,'#8b36f187',10);ink(c,'#c999ff',4.8);ink(c,'#fffbff',1.8)
}
function drawFx(c,fx,t,low){
  const {type,arg,at,duration}=fx
  const d=Math.min(1,(t-at)/duration),p=1-(1-d)**2
  const {x,y}=arg
  c.save();c.globalAlpha=Math.min(1,(1-d)*2)
  if(type==='bolt')lightning(c,arg,d)
  else if(type==='hit')label(c,arg.amount,x,y-18-23*p,arg.amount>65?15:12,arg.amount>65?'#ffcb58':'#fff6db')
  else if(type==='kill')label(c,'+'+arg.amount,x,y-3-22*p,13,'#ffdf76','#553120')
  else if(type==='leak')label(c,'−'+arg.weight,x,y-26-36*p,18,'#ff9785')
  else{
    const {tint,radius}=arg
    const r=radius*(.12+.88*p)
    glow(c,x,y,r,tint+'c2')
    disk(c,x,y,r,r*.81,tint+'43',tint,2.6-1.6*d)
    if(!low)for(let i=0;i<11;i++){
      const a=i*2.4,l=r*(.87+.33*Math.sin(a*33))
      const tx=x+l*Math.cos(a),ty=y+l*.84*Math.sin(a)-p*5
      sparkle(c,tx,ty,(i%3+1)*(3-2*d),i%3?tint:'#fffedd')
    }
  }
  c.restore()
}

export function paintDefense(canvas,b,low){
  const scale=low?1.5:2
  const c=setup(canvas,scale)
  const terrain=document.createElement('canvas'),land=setup(terrain,scale)
  const map=QUARTERS[b.m.zone],sprites={},effects=[]
  let dirty=true,dead=false,time=0,lastHit=0,flash=0
  for(const id of [map.art,'city','rally',...GUNS.map(g=>g.pic),...[...map.units,map.enemy].map(i=>'m'+i)]){
    const image=new Image()
    image.onload=()=>{dirty=true};image.src=asset(id);sprites[id]=image
  }
  const add=(type,arg,duration)=>{
    if(effects.length>(low?22:55))effects.shift()
    effects.push({type,arg,duration,at:time})
  }
  function event(type,e){
    if(type==='hit'){
      if(!low&&(time-lastHit>.077||e.target.boss)){
        add(type,{x:e.target.x,y:e.target.y,amount:e.amount},.46);lastHit=time
      }
    }else if(type==='bolt')add(type,e,.23)
    else if(type==='build'||type==='sell')add(type,{...b.pads[e.pad],tint:'#ffeb82',radius:43},.5)
    else if(type==='splash')add(type,{...e,tint:e.kind===4?'#ff8345':GUNS[e.kind].color},e.kind===4?.48:.31)
    else if(type==='kill')add(type,{x:e.x,y:e.y,amount:e.bounty},.56)
    else if(type==='heal')add(type,{x:e.x,y:e.y,tint:'#78ffb0',radius:51},.5)
    else if(type==='leak'){add(type,e,.59);flash=.24}
  }
  function draw(dt,selected,cursor){
    if(dead)return
    time+=dt
    const anim=low?0:time
    if(dirty){baseLayer(land,b,sprites,map);dirty=false}
    c.drawImage(terrain,0,0,360,450)
    if(b.phase==='deploy')pulseRoads(c,b,anim)
    const pick=b.pads[selected],t=b.towers[selected]
    if(pick&&!cursor){
      const r=t?rangeOf(t,b.doctrine):0
      if(r)disk(c,pick.x,pick.y,r,r,'#c2ffcc34','#fffab3',1.4)
    }
    for(let i=0;i<b.pads.length;i++)plinth(c,b.pads[i],b.towers[i],selected===i&&!cursor,anim)
    for(let i=0;i<b.pads.length;i++){
      const t=b.towers[i]
      if(t)structure(c,b.pads[i],t,sprites[GUNS[t.kind].pic],anim)
    }
    for(const e of b.creeps)enemy(c,e,sprites['m'+e.id],anim)
    for(const shot of b.shots)missile(c,shot,b.clock)
    for(let i=effects.length-1;i>=0;i--){
      const fx=effects[i]
      if(time>=fx.at+fx.duration)effects.splice(i,1)
      else drawFx(c,fx,time,low)
    }
    if(flash>0&&!low){
      c.strokeStyle='rgba(255,50,30,'+flash*2+')';c.lineWidth=20;c.strokeRect(0,0,360,450);flash-=dt
    }
    if(cursor){
      const {x,y}=cursor,r=MISSILE_RANGE
      disk(c,x,y,r,r,'#d0382c4d','#fff4b2',2)
      disk(c,x,y,r*.35,r*.35,null,'#fff5bf',2)
      line(c,x-13,y,x+13,y,'#fff',2);line(c,x,y-13,x,y+13,'#fff',2)
    }
  }
  function destroy(){
    dead=true
    for(const i of Object.values(sprites))i.onload=null
    effects.length=0;terrain.width=1;canvas.width=1
  }
  return {event,draw,destroy}
}
