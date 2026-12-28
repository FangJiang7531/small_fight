import {drawArt,texture,TAU,oval,beam,burst,spark,outlinedText,fade,round} from '../visual/geometry.js'
import {ringAt} from './course.js'

const colors=['#ddffff','#ffbc41','#3debf7','#ff8eba','#ac8aff']
const widths=[94,109,90],poses=[0,1,2,1]
const center=210,unit=2.27,near=.678,horizon=.342
const scaleAt=d=>82/(82+d)
const yAt=(k,h)=>h*(horizon+(near-horizon)*k)
const xAt=(k,x)=>center+x*k*unit
const glow=['#ffc75a','#63f9ff','#ffabc7','#d2a8ff']
const marks=['#fff8aa','#b1fcff','#ffc9db','#f4dbff']

// 真实距离决定投影大小和环心。近景的瞄准刻度、指针、角色与碰撞坐标共用同一比例。
export class CourseView{
  constructor(canvas,f,rival,low,trail){
    this.el=canvas;this.c=canvas.getContext('2d',{alpha:false})
    this.f=f;this.low=low;this.rival=rival;this.trail=trail
    this.scene=texture('course'+f.route.zone)
    this.last=null;this.history=[];this.axis=0
    const ids=new Set(['port'+f.route.zone,'port'+(f.route.zone+3),'port8','gate1','gate'+f.route.zone,'gate3'])
    for(const a of [f,rival])if(a)for(let i=0;i<3;i++)ids.add('flyer'+(a.pilot*3+i))
    this.ready=Promise.all([this.scene,...[...ids].map(texture)].map(im=>im.decode().catch(()=>{})))
    this.resize()
  }
  resize(){
    const b=this.el.getBoundingClientRect()
    if(!b.width||!b.height)return
    const scale=Math.min(devicePixelRatio||1,this.low?1.3:2)
    this.el.width=Math.round(b.width*scale);this.el.height=Math.round(b.height*scale)
    this.h=420*b.height/b.width
    this.c.setTransform(this.el.width/420,0,0,this.el.height/this.h,0,0)
    this.paint()
  }
  event(e){this.last={...e,tick:this.f.tick}}
  pointer(x){
    const r=this.el.getBoundingClientRect()
    return Math.round(((x-r.left)*420/r.width-center)/unit)
  }
  paint(){
    const {c,f,h,rival,scene}=this
    if(!h)return
    const t=f.tick/60,z=f.z/60
    c.globalAlpha=1;c.fillStyle='#2b7198';c.fillRect(0,0,420,h)
    if(scene.naturalWidth){
      const k=Math.max(445/scene.naturalWidth,h/scene.naturalHeight)
      const w=scene.naturalWidth*k,H=scene.naturalHeight*k
      c.drawImage(scene,(420-w)/2-(this.low?0:f.x/64),(h-H)*horizon,w,H)
    }
    const base=c.createLinearGradient(0,h*.55,0,h)
    base.addColorStop(0,'#1d395700');base.addColorStop(.68,'#09285464');base.addColorStop(1,'#092138b8')
    c.fillStyle=base;c.fillRect(0,h*.55,420,h*.45)
    this.vista(z,t)
    this.wake(z,t)
    for(let j=Math.min(f.route.rings-1,f.next+3);j>=f.next;j--){
      const g=f.route.gates[j],d=(g.z-f.z)/60
      const k=scaleAt(d),x=ringAt(g,f.tick),y=yAt(k,h),current=j===f.next
      this.hoop(xAt(k,x),y,g.radius*unit*k,g,current,k,t)
      if(g.fork)this.hoop(xAt(k,-x),y,g.radius*unit*k,g,current,k,t)
    }
    if(!f.gate)this.goal()
    if(rival&&!rival.finished&&rival.z>f.z-2000){
      const d=Math.max(-25,(rival.z-f.z)/60),s=scaleAt(d)
      this.glider(rival,xAt(s,rival.x/10),yAt(s,h),.86*s,true)
    }
    const x=xAt(1,f.x/10),y=h*near
    this.exhaust(x,y,t)
    this.glider(f,x,y,1,false)
    this.response()
    this.guides(x)
    c.globalAlpha=1
  }
  vista(z,t){
    const {h,c,f}=this,zone=f.route.zone
    for(let i=0;i<2;i++){
      const offset=i?79:3,sign=i?-1:1
      const d=176-((z+offset)%176),p=1-d/176
      const x=center+sign*(94+241*p**3)
      const y=h*(.34+.29*p**2)-i*56+Math.sin(t*1.5+i)*4
      c.globalAlpha=fade(p*3.4)*.94
      drawArt(c,'port'+(zone+3*((Math.floor((z+offset)/176)+i)%2)),x,y,41+145*p*p)
    }
    c.globalAlpha=1
  }
  wake(z,t){
    const {h,c,f,low}=this
    for(const side of [-1,1]){
      beam(c,210,h*horizon,210+side*262,h*.82,'#fff8d049',1.3)
      for(let i=0;i<11;i++){
        const k=scaleAt(((i*36-z)%396+396)%396)
        const x=210+side*183*k,y=yAt(k,h)
        c.globalAlpha=fade((k-.18)*3)
        spark(c,x,y,k*7,k*9,'#fff8da')
      }
    }
    if(!low){
      const fast=!!f.boost
      for(let i=0;i<(fast?48:15);i++){
        const a=i*2.4,d=((t*(fast?1.9:.65)+i*.587)%1)**1.6
        const x=Math.cos(a)*365,y=Math.sin(a)*h*.62
        c.globalAlpha=Math.sin(d*Math.PI)*(fast?.71:.39)
        beam(c,210+x*d,h*.42+y*d,210+x*d*(fast?1.24:1.11),h*.42+y*d*(fast?1.24:1.11),'#f7ffff',d*3+.18)
      }
    }
    c.globalAlpha=1
  }
  hoop(x,y,r,g,current,k,t){
    const {c,f}=this
    const palette=g.amplitude?1:f.route.id===3?3:f.route.zone
    const color=glow[palette]
    c.save();c.translate(x,y)
    c.globalAlpha=current?1:.68
    oval(c,0,0,r,r,'#16488242','#5c362fbc',Math.max(1.8,9*k))
    oval(c,0,0,r,r,null,color,Math.max(1.5,6*k))
    drawArt(c,'gate'+palette,0,0,r*2.35,r*2.35)
    if(current){
      c.save()
      const m=6*unit*k
      c.setLineDash([3,3]);oval(c,0,0,m,m,'#efffff3d','#fffbe3',1.5);c.restore()
      spark(c,0,0,4*k,6*k,'#fff6bd')
      if(g.amplitude){
        for(const s of [-1,1]){
          const p=r*1.15+6
          for(const d of [-1,1]){
            beam(c,s*p,d*6,s*(p+6),0,'#165266',5)
            beam(c,s*p,d*6,s*(p+6),0,'#aeffff',2.4)
          }
        }
      }
      if(!this.low){
        const a=t*2.4
        for(let i=0;i<5;i++){
          const rad=a+i*TAU/5
          spark(c,r*1.03*Math.cos(rad),r*1.03*Math.sin(rad),k*(3+i),k*(6+i),marks[palette])
        }
      }
    }
    c.restore()
  }
  goal(){
    const {c,h,f}=this
    const k=scaleAt((f.route.finish-f.z)/60),y=yAt(k,h)
    c.save();c.translate(210,y);c.scale(k,k)
    for(let i=0;i<22;i++)for(let j=0;j<2;j++){
      c.fillStyle=(i+j)%2?'#ffe5a2':'#274354'
      c.fillRect(-209+i*19,j*19-90,19,19)
    }
    drawArt(c,'port8',0,-81,74)
    outlinedText(c,'终　点',0,-24,23,'#fff8c2','#453524')
    c.restore()
  }
  glider(a,x,y,s,shadow){
    const c=this.c,n=this.low?1:poses[Math.floor(a.tick/7)%4]
    c.save();c.translate(x,y)
    if(shadow){
      c.globalAlpha=.62
      if(Math.abs(this.f.z-a.z)<920&&Math.abs(this.f.x-a.x)<280)c.globalAlpha=.29
      round(c,-30,-50*s-12,60,19,5,'#072441cd')
      outlinedText(c,'对手',0,-50*s-2,12,'#bcf6ff','#072441')
    }
    c.scale(s,s)
    if(!this.low)c.rotate(a.vx*.008)
    const w=widths[n]
    drawArt(c,'flyer'+(a.pilot*3+n),0,[-11,0,12][n],w,w)
    if(!shadow){
      oval(c,0,0,6.8,6.8,'#e6ffff','#0d364c',2.2)
      oval(c,0,0,3.8,3.8,'#25d9e7')
    }
    c.restore()
  }
  exhaust(x,y,t){
    const {c,f,low,history}=this
    const color=colors[this.trail]
    if(history[0]?.tick!==f.tick){
      history.unshift({x,tick:f.tick})
      if(history.length>31)history.pop()
    }
    if(!low){
      for(const s of [-1,1]){
        c.beginPath();c.moveTo(x+s*15,y+9)
        for(const pt of history){
          const dt=(f.tick-pt.tick)/30
          c.lineTo(pt.x+s*(15+dt*22),y+9+dt*(f.boost?250:156))
        }
        const g=c.createLinearGradient(0,y,0,y+160)
        g.addColorStop(0,color);g.addColorStop(.54,color+'8c');g.addColorStop(1,color+'00')
        c.lineWidth=f.boost?9:3;c.strokeStyle=g;c.stroke()
      }
      for(let i=0;i<16;i++){
        const u=(i*.273+t*2)%1
        c.globalAlpha=(1-u)*.96
        spark(c,x+(i%2?-1:1)*(13+i*u*2),y+24+u*145,2.4,5+u*3,color)
      }
      c.globalAlpha=1
    }
    if(f.boost)burst(c,x,y+30,41,color)
  }
  response(){
    const {c,h,f,low,last:e}=this
    if(!e)return
    const u=(f.tick-e.tick)/49
    if(u<0||u>1)return
    const color=e.precise?'#fff7ac':e.pass?'#a5fff1':'#ffb7a1'
    c.save();c.globalAlpha=fade(2-u*2)
    if(!low){
      const x=xAt(1,e.center),y=h*near
      for(let i=0;i<16;i++){
        const a=i*TAU/16+u*.18,r=35+Math.sqrt(u)*(65+i%5*21)
        spark(c,x+Math.cos(a)*r,y+Math.sin(a)*r,4*(1-u),8*(1-u),color)
      }
    }
    const text=e.pass?(e.precise?'精准':'穿环')+(f.streak>1?' × '+f.streak:''):'漏环 · 减速'
    outlinedText(c,text,210,h*.274-(low?0:13*u),23,color,'#102e43')
    c.restore()
  }
  guides(x){
    const {c,h,f}=this,y=h*.824,g=f.gate
    c.save()
    round(c,44,y-6,332,12,6,'#061e38ab','#fff9d59b',1.2)
    if(g){
      const m=ringAt(g,f.tick),w=unit*g.radius
      for(const v of g.fork?[-m,m]:[m]){
        const at=xAt(1,v)
        round(c,at-w,y-5,w*2,10,5,g.amplitude?'#55e6ff':'#f4ad3d')
        round(c,at-6*unit,y-5,12*unit,10,4,'#fff7bc')
        if(f.next<2){
          const p=scaleAt((g.z-f.z)/60)
          c.setLineDash([4,7])
          beam(c,at,y-8,xAt(p,v),yAt(p,h)+w*p,'#fcffebc5',1.5)
          c.setLineDash([])
        }
      }
    }
    const goal=xAt(1,f.ghost?f.dx/10:this.axis)
    oval(c,goal,y,8,8,null,'#eaffff',2)
    oval(c,x,y,5,5,'#1dcada','#0d2d49',1.2)
    const msg=f.ghost?'录影回放':f.ready?'冲刺已就绪':f.next<2?'横滑瞄准亮色区域':!g?'全速冲线':g.fork?'双环任选其一':g.amplitude?'风环横移中':Math.ceil((g.z-f.z)/60)+' 米'
    outlinedText(c,msg,210,y+24,14,'#fffde7','#103450')
    c.restore()
  }
}
