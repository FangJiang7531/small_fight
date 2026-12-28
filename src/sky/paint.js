import {texture,drawArt,TAU,oval,beam,burst,spark,outlinedText,round,fade,ease} from '../visual/geometry.js'
import {CORE} from './flight.js'
import {randomStream} from '../battle.js'

const pigments=['#ff9927','#85e9ff','#96ed6c']
const drops={power:'flame',charge:'thunder',heart:'heart'}
const kinds={power:'火力强化',charge:'充能 +28',heart:'生命 +1'}
const wings=[0,1,2,1]

// 同一份纹理缓存同时服务于海图和战场。特效颗粒有数量上限，低动效仍保留预警线与受击点。
export class SkyView{
  constructor(canvas,f,low){
    this.el=canvas;this.c=canvas.getContext('2d',{alpha:false})
    this.f=f;this.low=low;this.color=pigments[f.dragon];this.seed=randomStream(f.route.seed+1437)
    this.fx=[];this.tail=[];this.powerAt=-2
    this.land=texture('air'+f.route.zone)
    const ids=[...Array.from({length:3},(_,i)=>'wing'+(3*f.dragon+i)),...Array.from({length:9},(_,i)=>'fleet'+i),...Object.values(drops)]
    this.ready=Promise.all([this.land,...ids.map(texture)].map(a=>a.decode().catch(()=>{})))
    this.resize()
  }
  resize(){
    const el=this.el,rect=el.getBoundingClientRect()
    if(!rect.width||!rect.height)return
    const k=Math.min(this.low?1.4:2,devicePixelRatio||1)
    el.width=Math.round(rect.width*k);el.height=Math.round(rect.height*k)
    this.h=420*rect.height/rect.width
    this.c.setTransform(el.width/420,0,0,el.height/this.h,0,0)
    this.c.imageSmoothingQuality='medium'
    this.paint()
  }
  event(name,e){
    const t=this.f.time,fx=this.fx
    if(name==='burst')this.powerAt=t
    if(name==='pickup'||name==='ouch')fx.push({kind:'word',text:name==='ouch'?'抵挡后续攻击':kinds[e.type],x:e.x,y:e.y,start:t,life:.72})
    if(name==='kill'||name==='ouch'){
      fx.push({kind:'ring',x:e.x,y:e.y,start:t,life:e.boss?.67:.38,r:e.boss?120:name==='ouch'?56:34,color:name==='ouch'?'#ff5839':'#ffc355'})
      if(!this.low)for(let i=0;i<(e.boss?30:8);i++){
        const a=this.seed()*TAU,speed=60+this.seed()*165
        fx.push({kind:'mote',x:e.x,y:e.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed-35,start:t,life:.27+this.seed()*.35,color:i%2?'#fff6a7':'#ff9823'})
      }
    }
    if(fx.length>170)fx.splice(0,fx.length-170)
  }
  sky(c,t,h){
    const land=this.land
    c.fillStyle=['#459caa','#416396','#9776b8'][this.f.route.zone]
    c.fillRect(0,0,420,h)
    if(land.complete&&land.naturalWidth){
      const height=Math.max(842,h),w=height*land.naturalWidth/land.naturalHeight
      const scrolled=this.low?0:t*41
      const row=Math.floor(scrolled/height),offset=scrolled%height
      for(let j=-1;j<=0;j++){
        const flip=(row-j)%2
        c.save();c.translate(210,offset+(j+flip)*height)
        if(flip)c.scale(1,-1)
        c.drawImage(land,-w/2,-1,w,height+2);c.restore()
      }
    }
    c.fillStyle='#10294342';c.fillRect(0,0,420,h)
    if(!this.low){
      for(let j=0;j<21;j++){
        const x=(47+193*j)%410,y=(t*(67+j%5*21)+j*137)%(h+160)-92
        beam(c,x,y,x,y+j%5*7+8,'#ffffff48',j%3===1?2.2:.9)
      }
      for(let i=0;i<6;i++){
        const x=i%2?409:10,y=(t*80+i*192)%(h+180)-80
        const g=c.createRadialGradient(x,y,0,x,y,84)
        g.addColorStop(0,'#fffdfa7a');g.addColorStop(1,'#ffffff00')
        c.fillStyle=g;c.fillRect(x-84,y-84,168,168)
      }
    }
    const gradient=c.createLinearGradient(0,0,0,h)
    for(const [k,v] of [[0,'#061c35cc'],[.15,'#092e4400'],[.68,'#08173200'],[1,'#021731b0']])gradient.addColorStop(k,v)
    c.fillStyle=gradient;c.fillRect(0,0,420,h)
  }
  warning(c,l,h,k,t){
    const {x,width:w}=l
    if(l.warn>0){
      c.fillStyle='#ba10384d';c.fillRect(x-w,0,w*2,h)
      c.save();c.setLineDash([8,6])
      if(!this.low)c.lineDashOffset=-t*40
      for(const dx of [-w,w])beam(c,x+dx,0,x+dx,h,'#ffde82',2)
      c.restore()
      for(let i=0;i<5;i++){
        const y=(208+i*92)*k
        beam(c,x-10,y-7,x,y,'#ffe8a6',3);beam(c,x+10,y-7,x,y,'#ffe8a6',3)
      }
      outlinedText(c,'避开',x,540*k,16,'#fff2c0','#8e1111')
    }else{
      beam(c,x,0,x,h,'#fd3021aa',w*2+9)
      beam(c,x,0,x,h,'#ffad2b',w*2-2)
      beam(c,x,0,x,h,'#fffcd1',w)
    }
  }
  enemy(c,f,k,t){
    const y=f.y*k+(this.low?0:Math.sin(f.age*4)*2)
    const width=f.boss?163:f.r*2.77
    c.save();c.translate(f.x,y)
    if(!this.low)c.rotate(Math.cos(f.angle+f.age*2.8)*(f.type===2?.17:.05))
    oval(c,0,width*.36,width*.28,width*.085,'#18335040')
    drawArt(c,'fleet'+f.type,0,0,width)
    if(f.pulse>0)burst(c,0,width*.18,width*(f.boss?.23:.38),this.color)
    if(this.f.ice>0){
      oval(c,0,0,width*.48,width*.45,'#82f8ff42','#e3fcff',1.5)
      for(let j=-1;j<2;j++)spark(c,width*j*.27,7+9*j,5,13,'#cbfdff')
    }
    c.restore()
    if(!f.boss&&f.hp<f.max&&f.hp>0){
      round(c,f.x-17,y-f.r-9,34,5,3,'#322335')
      round(c,f.x-16,y-f.r-8,32*f.hp/f.max,3,2,'#ffbd5d')
    }
  }

  rider(c,f,k,t){
    const p=f.p,x=p.x,y=p.y*k
    if(!this.low){
      if(!this.tail.length||t-this.tail.at(-1).t>.025)this.tail.push({t,x,y})
      this.tail=this.tail.filter(m=>t-m.t<.32)
      for(let i=1;i<this.tail.length;i++){
        const a=this.tail[i-1],b=this.tail[i]
        for(const dir of [-1,1]){
          const left=dir*(14+7*Math.cos(t*9))
          beam(c,a.x+left,a.y+21+220*(t-a.t),b.x+left,b.y+21+220*(t-b.t),this.color+'a8',6*(1-(t-b.t)/.32))
        }
      }
    }
    if(p.shield||p.guard>0){
      const color=p.shield?'#9bff99':'#fff7cb'
      oval(c,x,y,42,42,color+'2b',color,2.5)
      for(let j=0;j<4;j++)spark(c,x+Math.cos(j*1.57+t*4)*42,y+Math.sin(j*1.57+t*4)*42,5,9,color)
    }
    c.save();c.translate(x,y)
    const frame=this.low?1:wings[Math.floor(t*8.4)%4]
    if(!this.low)c.rotate(p.bank)
    if(p.guard>0&&!this.low)c.globalAlpha=.83+Math.sin(t*29)*.15
    drawArt(c,'wing'+(f.dragon*3+frame),0,0,111,74)
    c.restore()
    oval(c,x,y,CORE+2,CORE+2,'#143045c4','#dae7f58c',2)
    oval(c,x,y,CORE,CORE,'#ffffff','#15cce9',2)
    if(!f.assist&&t<4&&f.route.id===0){
      outlinedText(c,'拖动飞行 · 保护白点',210,699*k,16,'#fffce3','#12384c')
    }
  }
  spell(c,t,k){
    const f=this.f,h=this.h,delta=t-this.powerAt
    if(this.low||delta>1)return
    const q=fade(delta),r=ease(q)
    c.save();c.globalAlpha=fade((1-q)*1.7)
    const x=f.p.x,y=f.p.y*k
    if(f.dragon===0){
      for(let i=0;i<11;i++){
        const sx=(i*241)%401,sy=k*(148+(i*163)%410)
        const progress=ease((q-i*.024)*1.88)
        if(!progress)continue
        const a=sx+(1-progress)*130,b=sy-(1-progress)*472
        beam(c,a,b,a+38,b-121,'#fd5e265d',25)
        beam(c,a,b,a+30,b-98,'#ffe474d9',9)
        burst(c,a,b,progress>.9?45:28,'#ff5d1e')
        if(progress>.92)spark(c,a,b,15,32,'#fffbc7')
      }
    }else if(f.dragon===1){
      c.translate(x,y)
      for(let i=0;i<12;i++){
        c.rotate(TAU/12)
        beam(c,0,0,0,r*h*.85,'#c5fbff38',8)
        beam(c,0,0,0,r*h*.79,'#ffffffc1',2)
        for(const m of [-1,1])beam(c,0,r*190,m*47,r*230,'#e5ffffa8',3)
      }
    }else{
      for(let i=0;i<24;i++){
        const angle=i*TAU/24+q*3.2,rad=r*(i%2?195:302)
        c.save();c.translate(x+rad*Math.cos(angle),y-185*r+rad*Math.sin(angle))
        c.rotate(angle)
        oval(c,0,0,7,21,'#8afe82','#eafca0')
        beam(c,0,-17,0,18,'#428849',1.5)
        c.restore()
      }
    }
    c.restore()
    oval(c,x,y,h*r,h*r,null,this.color+'98',8*(1-r)+1)
  }
  effects(c,t,k){
    this.fx=this.fx.filter(o=>o.start+o.life>=t)
    for(const o of this.fx){
      const d=t-o.start,q1=d/o.life
      c.globalAlpha=fade((1-q1)*2)
      if(o.kind==='ring'){
        const r=o.r*ease(q1)
        oval(c,o.x,o.y*k,r,r,null,o.color,4*(1-q1)+1)
        burst(c,o.x,o.y*k,o.r*(1-q1),o.color)
      }else if(o.kind==='mote'){
        spark(c,o.x+o.vx*d,o.y*k+o.vy*d+218*d*d,4*(1-q1),7*(1-q1),o.color)
      }else outlinedText(c,o.text,Math.min(365,Math.max(55,o.x)),o.y*k-42-31*q1,16,'#fffec6','#224033')
    }
    c.globalAlpha=1
  }

  paint(){
    if(!this.h)return
    const {f,c,h}=this,t=f.time,k=h/800
    c.save();c.lineCap='round'
    this.sky(c,t,h)
    for(const l of f.lines)this.warning(c,l,h,k,t)
    for(const q of f.shots){
      c.save();c.translate(q.x,q.y*k);c.rotate(Math.atan2(q.vx,-q.vy*k))
      if(f.dragon===2){
        oval(c,0,0,5,11,'#92ff5d','#25792c')
        beam(c,0,-8,0,10,'#ffffd5',1.6)
      }else{
        beam(c,0,22,0,0,f.dragon?'#1c77c7a3':'#db330ca6',10)
        beam(c,0,18,0,-3,this.color,6)
        spark(c,0,0,5,12,'#fffccf')
      }
      c.restore()
    }
    for(const a of f.foes)if(a.hp>0)this.enemy(c,a,k,t)
    for(const o of f.drops){
      oval(c,o.x,o.y*k,16,16,'#113349','#ffecad',2)
      drawArt(c,drops[o.type],o.x,o.y*k,25)
      if(!this.low)spark(c,o.x+12*Math.cos(t*5),o.y*k+12*Math.sin(t*5),4,7,'#fffebc')
    }
    this.spell(c,t,k)
    this.effects(c,t,k)
    this.rider(c,f,k,t)
    // 敌弹最后绘制，龙翼和爆炸都不能遮住正在靠近的弹芯。
    for(const o of f.orbs){
      const x=o.x,y=o.y*k,r=o.r
      beam(c,x,y,x-o.vx*.052,y-o.vy*.052,'#b9164da1',r*1.2)
      oval(c,x,y,r+1,r+1,'#f51c54','#681a43',2)
      oval(c,x,y,r*.6,r*.6,'#ffad45','#ffeeb5',1.6)
      oval(c,x-1,y-1,2.3,2.3,'#fffeeb')
    }
    if(f.combo>=4)outlinedText(c,f.combo+' 连斩',365,151*k,18,'#ffe69b','#68292b')
    c.restore()
  }
}
