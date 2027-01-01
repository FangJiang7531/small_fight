import {asset} from '../ui.js'
import {ARTS,evolved,W,H} from './book.js'
import {clip} from './run.js'

const tau=Math.PI*2,cos=Math.cos,sin=Math.sin
const colors=[...ARTS.map(a=>a.color),'#ffe88c','#ffffff']
const dragonInk=['#ff9052','#8deaff','#7fffb8']
function glow(c,x,y,r,ink,alpha=1){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,ink);g.addColorStop(1,ink+'00')
  const prior=c.globalAlpha;c.globalAlpha*=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.globalAlpha=prior
}
function disk(c,x,y,r,fill,stroke,width=1,ry=r){
  c.beginPath();c.ellipse(x,y,r,ry,0,0,tau)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function line(c,x,y,X,Y,color,width){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function poly(c,n,r,alt,color,offset=0){
  c.beginPath()
  for(let j=0;j<n*2;j++){
    const a=j*Math.PI/n+offset,d=j%2?alt:r
    c.lineTo(d*cos(a),d*sin(a))
  }
  c.closePath();c.fillStyle=color;c.fill()
}
function star(c,x,y,r,ink,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(.74,1);poly(c,4,r,r*.27,ink);c.restore()
}
function text(c,word,x,y,color,size){
  c.font='900 '+size+'px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineWidth=3;c.strokeStyle='#191129'
  c.strokeText(word,x,y);c.fillStyle=color;c.fillText(word,x,y)
}
function ring(c,x,y,r,tint,lite,spikes=0){
  c.save();c.translate(x,y)
  disk(c,0,0,r,tint+'23',tint,lite?1.5:3)
  if(!lite){
    disk(c,0,0,r*.91,null,'#ffffeece',1.3)
    if(spikes)for(let i=0;i<spikes;i++){
      c.rotate(tau/spikes);c.save();c.translate(r*.96,0)
      poly(c,4,r*.14,3,i%2?tint:'#f8fffe',.32);c.restore()
    }
  }
  c.restore()
}
function blade(c,o,bright,low){
  c.save();c.translate(o.x,o.y);c.rotate(o.theta+Math.PI/2)
  const k=bright?'#ffbf37':'#ffe491'
  if(!low){
    for(let i=6;i>0;i--)line(c,-i*4,-i*i*.16,-i*4+5,-((i-1)**2)*.16,k+(i>=4?'59':'c7'),7-i)
    glow(c,0,0,17,k,.6)
  }
  c.beginPath();c.moveTo(-5,-3);c.lineTo(6,-3);c.lineTo(15,0);c.lineTo(6,3);c.lineTo(-5,3)
  c.closePath();c.lineWidth=1.7;c.strokeStyle='#ab5e20';c.stroke();c.fillStyle='#fffeda';c.fill()
  line(c,-10,0,-3,0,'#663511',4.5);line(c,-5,-6,-5,6,'#ffb94d',2.7);disk(c,-5,0,1.9,'#56fff5')
  c.restore()
}
function bolt(c,path,age,low){
  c.beginPath()
  for(let i=1;i<path.length;i++){
    const a=path[i-1],z=path[i],n=Math.max(3,Math.floor(Math.hypot(a.x-z.x,a.y-z.y)/11))
    c.moveTo(a.x,a.y)
    for(let j=1;j<n;j++){
      const k=low?0:sin(i*57+j*23+Math.floor(age/3))*7
      c.lineTo(a.x+(z.x-a.x)*j/n+k,a.y+(z.y-a.y)*j/n-k*.53)
    }
    c.lineTo(z.x,z.y)
  }
  if(!low){c.strokeStyle='#7e22ffd1';c.lineWidth=7;c.stroke()}
  c.strokeStyle='#e193ff';c.lineWidth=3.5;c.stroke()
  c.strokeStyle='#fff3ff';c.lineWidth=1.4;c.stroke()
}
function warning(c,v,t){
  const ink=v.frost?'#8eeaff':'#ff644a',q=clip(1-(v.at-t)/35,0,1)
  c.save()
  if(v.line){
    c.translate(v.x,v.y);c.rotate(Math.atan2(v.dy,v.dx))
    c.fillStyle='#ff402c52';c.fillRect(0,-v.r,680,v.r*2)
    c.fillStyle='#ee2b1259';c.fillRect(0,-v.r*q,680,2*v.r*q)
    line(c,0,v.r,680,v.r,ink,1.8);line(c,0,-v.r,680,-v.r,ink,1.8)
    for(let i=0;i<18;i++){
      const x=i*39+t%39
      line(c,x,-6,x+7,0,'#ffc292bd',2);line(c,x,6,x+7,0,'#ffc292bd',2)
    }
  }else{
    disk(c,v.x,v.y,v.r,ink+'2a',ink,2)
    disk(c,v.x,v.y,q*v.r,ink+'55','#ffd9b2b8',1)
    text(c,'!',v.x,v.y,'#fff6c5',19)
  }
  c.restore()
}
export function watchField(canvas,b,low){
  const c=canvas.getContext('2d',{alpha:false})
  const density=Math.min(low?1.65:2.45,window.devicePixelRatio||1.5)
  canvas.width=Math.round(W*density);canvas.height=Math.round(H*density)
  c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
  c.lineJoin='round';c.lineCap='round'
  const store={},fx=[],labels=[]
  const names=[b.m.art,'h'+b.pilot,...Array.from({length:16},(_,i)=>'m'+i),'watchArt5',...(b.dragon>=0?['u'+(6+b.dragon)]:[])]
  const ready=Promise.all(names.map(key=>{
    const im=new Image();store[key]=im;im.src=asset(key)
    return im.decode?.().catch(()=>{})
  }))
  const ambience=c.createLinearGradient(0,0,0,H)
  ambience.addColorStop(0,'#04152981');ambience.addColorStop(.28,'#05132716')
  ambience.addColorStop(.73,'#06192613');ambience.addColorStop(1,'#010c2042')
  let impulse=0
  function sprite(key,x,y,w,flip=false,tilt=0){
    const im=store[key];if(!im?.naturalWidth)return
    const h=Math.min(w*1.35,w*im.naturalHeight/im.naturalWidth)
    c.save();c.translate(x,y);if(flip)c.scale(-1,1);if(tilt)c.rotate(tilt)
    c.drawImage(im,-w/2,-h/2,w,h);c.restore()
  }
  function event(type,d){
    const at=b.tick
    if(type==='learn'||type==='chief')return
    if(type==='hit'||type==='heal'||type==='hurt'){
      const earned=type!=='hit'
      if(earned||!low&&(d.big||at%3===0||d.dead&&labels.length<7)){
        if(labels.length>=18)labels.shift()
        labels.push({x:d.x,y:d.y,at,ttl:earned?25:17,str:(type==='heal'?'+':type==='hurt'?'−':'')+d.n,
          ink:earned?type==='heal'?'#93ffb6':'#ff8778':colors[d.k],size:earned?17:d.big?14:11})
      }
      if(type==='hurt'&&!low)impulse=3
      if(type==='hit'&&(!d.dead||low))return
    }
    if(low&&['dash','pounce','hit','heal','hurt'].includes(type))return
    if(type==='nova'||type==='strike')impulse=low?0:3
    if(fx.length>=64)fx.shift()
    fx.push({type,at,ttl:({bolt:10,nova:26,dash:9,hit:10,shield:16,pounce:13})[type]||15,d:{...d}})
  }
  function floor(t){
    c.fillStyle='#091a29';c.fillRect(-6,-6,W+12,H+12)
    const ground=store[b.m.art]
    if(ground.naturalWidth)c.drawImage(ground,-3,-3,W+6,H+6)
    c.fillStyle=ambience;c.fillRect(0,0,W,H)
    if(!low)for(let i=0;i<26;i++){
      const x=(i*71+cos(.014*t+i)*15+20)%W,y=(i*31+2*H-t*.32+2000)%H
      c.globalAlpha=.36+.34*sin(t*.043+i*32)
      star(c,x,y,1+i%4,b.m.ward.color,t*.02)
    }
    c.globalAlpha=1
    for(const v of b.risks)warning(c,v,t)
    for(const f of b.fire){
      const k=clip((f.at-t)/12,0,1)
      if(k){
        disk(c,f.x,f.y,19,null,'#ffbd66aa',1)
        line(c,f.x,f.y-k*85,f.x+7,f.y-k*120,'#ff8024cf',6)
        disk(c,f.x,f.y-k*85,7,'#ffec8b','#ff793e',2)
      }else{
        disk(c,f.x,f.y,f.r*.85,'#ff6e252c','#ef832f8a',1)
        for(let i=0;i<9;i++)star(c,f.x+sin(i*31)*29,f.y-cos(i*21)*28,4,'#ffad64')
      }
    }
    for(const v of b.motes){
      const y=v.y+sin((t+v.t)*.15)*1.5
      star(c,v.x,y,6,'#78ffc6',.15);disk(c,v.x,y,1.7,'#fff8a9')
    }
  }
  function mob(e,t){
    const w=e.boss?78:e.elite?49:e.id===7?37:e.r*3.1
    const swing=low||e.freeze?0:sin(t*.32+e.uid)
    disk(c,e.x,e.y+w*.25,w*.37,'#09112477',null,1,w*.098)
    if(e.elite||e.boss)disk(c,e.x,e.y,w*.48,'#ff5b201c','#ffcf66d1',1.3)
    if(e.charge>11)line(c,e.x,e.y,e.x+cos(e.rush)*68,e.y+sin(e.rush)*68,'#ff954782',9)
    sprite('m'+e.id,e.x,e.y-3-Math.abs(swing)*2,w,e.face>0,swing*.048)
    if(e.freeze)disk(c,e.x,e.y-3,w*.45,'#7edef574','#aceffe',1.35)
    if(e.flash&&!low)star(c,e.x,e.y-4,9,'#fff4af')
    if((e.elite||e.hp<e.max*.75)&&!e.boss){
      const y=e.y-w*.59
      line(c,e.x-10,y,e.x+10,y,'#140e18',3.4)
      line(c,e.x-10,y,e.x-10+20*e.hp/e.max,y,e.elite?'#ffe49c':'#fe806d',1.8)
    }
  }
  function hero(t){
    const p=b.p,moving=p.dx||p.dy
    const swing=low||!moving?0:sin(t*.47)
    if(b.dragon>=0){
      sprite('u'+(6+b.dragon),clip(p.x-p.face*23,13,W-13),p.y+(p.y<53?33:-32)+(low?0:sin(t*.13)*3),25,p.face<0)
    }
    if(b.sliding?.left&&!low)for(let i=3;i>0;i--){
      c.globalAlpha=.4-i*.09
      sprite('h'+b.pilot,p.x-i*b.sliding.dx,p.y-i*b.sliding.dy-6,39,p.face<0)
    }
    c.globalAlpha=1
    disk(c,p.x,p.y+10,18,'#05122676','#ffdc87d1',1.6,7)
    sprite('h'+b.pilot,p.x,p.y-6-Math.abs(swing)*2,42,p.face<0,swing*.044)
    if(p.ward||p.inv)ring(c,p.x,p.y-4,24,p.ward?'#ffdb70':'#7af8ff',true)
    if(b.arts[5])sprite('watchArt5',p.x+cos(t*.043)*26,p.y-15+sin(t*.043)*22,11)
    for(const o of b.slots)blade(c,o,evolved(b.arts,0),low)
    const below=p.y<46,y=p.y+(below?22:-32)
    line(c,p.x-13,y,p.x+13,y,'#052129',5.3)
    line(c,p.x-13,y,p.x-13+26*p.hp/p.max,y,p.hp/p.max<.28?'#ff9470':'#83fbb7',3.3)
    star(c,p.x,y+(below?9:-9),5,'#fff7bf')
  }
  function effects(t){
    for(let i=fx.length-1;i>=0;i--){
      const {type,d,at,ttl}=fx[i],age=t-at
      if(age>=ttl){fx.splice(i,1);continue}
      const u=age/ttl,v=1-u
      c.save();c.globalAlpha=Math.min(1,2*v)
      if(type==='bolt')bolt(c,d.path,age,low)
      if(type==='pounce')text(c,'!',d.x,d.y-20,'#ffdd8a',14)
      if(type==='hit'){
        for(let j=0;j<5;j++)star(c,d.x+cos(j*1.257+at)*u*20,d.y+sin(j*1.257+at)*u*20,6*v,colors[d.k],u*2)
      }
      if(type==='ring'){
        const ink=colors[d.k]
        ring(c,d.x,d.y,d.r*(1-v**3),ink,low,d.k===2?15:0)
        if(d.k===3&&!low)glow(c,d.x,d.y,d.r*v,'#ffb229',.68)
      }
      if(type==='strike'){
        if(d.line)line(c,d.x,d.y,d.x+d.dx*720,d.y+d.dy*720,'#ffd38c',v*20)
        else ring(c,d.x,d.y,d.r,d.frost?'#aeebff':'#ff9465',low,10)
      }
      if(type==='nova'){
        const col=dragonInk[d.dragon]||'#ffda70',r=590*(1-v**1.7)
        if(!low){
          c.save();c.translate(d.x,d.y);c.rotate(.83*u)
          for(let j=0;j<21;j++){
            c.rotate(tau/21)
            c.beginPath();c.moveTo(9,0);c.lineTo(r,10+j%3*6);c.lineTo(r,-10)
            c.fillStyle=col+'43';c.fill()
          }
          c.restore()
          if(d.dragon>=0)sprite('u'+(6+d.dragon),-65+510*u,d.y+80-u*166,88,false,-.12)
        }
        ring(c,d.x,d.y,r,col,low,20);ring(c,d.x,d.y,r*.57,col,low)
      }
      if(type==='shield'||type==='dash')ring(c,d.x,d.y,12+u*31,'#80ffff',true)
      c.restore()
    }
    for(let i=labels.length-1;i>=0;i--){
      const o=labels[i],k=(t-o.at)/o.ttl
      if(k>=1){labels.splice(i,1);continue}
      c.globalAlpha=Math.min(1,2*(1-k))
      text(c,o.str,clip(o.x,16,W-16),clip(o.y-20-(low?0:k*27),13,H-12),o.ink,o.size)
    }
    c.globalAlpha=1
  }
  function draw(stick){
    const t=b.tick
    c.save()
    if(impulse>0&&!low){c.translate(impulse*sin(t*7),impulse*cos(t*7));impulse-=.6}
    floor(t)
    for(const e of b.mobs)if(e.hp>0)mob(e,t)
    for(const s of b.arrows){
      line(c,s.x-s.dx*1.45,s.y-s.dy*1.45,s.x,s.y,'#56eea9',3.1)
      line(c,s.x-s.dx,s.y-s.dy,s.x,s.y,'#fcffc8',1.65)
    }
    hero(t);effects(t)
    for(const s of b.shots){
      disk(c,s.x,s.y,s.r+1.2,'#f9583a','#691523',1.4)
      disk(c,s.x,s.y,s.r-1,'#ffe7a9')
    }
    if(stick){
      const {x,y,dx,dy}=stick
      disk(c,x,y,31,'#031e3963','#def3f7ab',1.3)
      disk(c,x+dx*21,y+dy*21,13,'#f1f6ff6b','#fff6df',1.6)
    }
    c.restore()
  }
  return {draw,event,ready}
}
