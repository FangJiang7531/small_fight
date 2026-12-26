import {randomStream} from '../battle.js'
import {clamp} from '../world.js'
import {Projection,TAU,linear,fade,oval,round,beam,spark,outlinedText,texture,preload} from './geometry.js'
import {BattleFX,sizeOf} from './effects.js'

const floorColors={meadow:'#554f2480',tundra:'#1e466583',arena:'#60311573',ember:'#3c1d3985'}

// 以脚底为锚点的单位姿态。碰撞、寻敌、命中与点击始终使用模拟器的地面位置。
export class BattleField{
  constructor(canvas,b,low){
    this.b=b
    this.p=new Projection(canvas)
    this.low=low
    this.fx=new BattleFX(b,this.p,low)
    this.prev=new WeakMap()
    this.load=preload(b)
    this.actors=[]
    const rand=randomStream(b.seed^190192)
    this.motes=Array.from({length:33},()=>({x:rand()*420,y:rand(),z:.35+.95*rand(),phase:rand()*TAU}))
  }
  resize(heading,deck){this.p.resize(heading,deck)}
  beforeStep(){
    for(const u of this.b.units){
      let point=this.prev.get(u)
      if(!point){point={x:0,y:0};this.prev.set(u,point)}
      point.x=u.x;point.y=u.y
    }
  }
  pointAt(cx,cy){
    const v=this.p.world(cx,cy)
    let chosen=null,d=1e9
    for(const a of this.actors){
      if(!a.u.side||a.u.hp<=0)continue
      const dx=v.x-a.x,dy=(this.p.y(v.y)-(a.feet-a.h*.56-a.rise))
      const score=(dx*dx+dy*dy)/(a.size**2)
      if(score<.40&&score<d){d=score;chosen=a.u}
    }
    return chosen?{x:chosen.x,y:chosen.y-18}:v
  }
  render(time,dt,alpha){
    const {b,p,fx}=this,{ctx:c}=p
    if(!p.height)return
    fx.update(time,dt)
    c.clearRect(0,0,p.width,p.height)
    c.save()
    if(fx.kick>0)c.translate(Math.cos(time*75)*fx.kick,Math.sin(time*60)*fx.kick*.67)
    this.ambience(time)
    this.positions(time,alpha)
    for(const u of this.actors)this.ground(u,time)
    fx.under(c)
    for(const a of this.actors)this.sprite(a,time)
    for(const a of this.actors)this.health(a,time)
    fx.over(c)
    c.restore()
  }
  positions(time,alpha){
    const {b,low,p,prev}=this
    const shrink=clamp(1-(b.units.length-18)*.0056,.72,1)
    const focus=b.focusEnd>b.clock?b.focus:null
    this.actors.length=0
    for(const u of b.units){
      if(u.hp<=0)continue
      const before=prev.get(u),img=texture(u.pic)
      const theta=time*(u.fly?5.2:15)+u.uid*2.47
      const frozen=u.frozen>0||u.stun>0
      const walk=u.walk&&!frozen
      const attack=low||frozen?0:Math.sin(fade(u.attack/.26)*Math.PI)
      const brace=low?0:fade(u.hit/.13)
      const phase=walk&&!low?Math.sin(theta):0
      const size=sizeOf(u)*p.scale*(u.boss||u.type==='h'?1:u.type==='d'?Math.max(.93,shrink):shrink)
      const r=img.naturalWidth&&img.naturalHeight?img.naturalWidth/img.naturalHeight:1
      const w=Math.min(size,size*r),h=Math.min(size,size/r)
      const x0=before?linear(before.x,u.x,alpha):u.x
      const y0=before?linear(before.y,u.y,alpha):u.y
      const x=clamp(x0,w*.35,p.width-w*.35)
      const flyHeight=u.fly?Math.min(24,Math.max(4,p.y(y0)-h-p.head-5)):0
      const drift=u.fly?flyHeight+(low||frozen?0:Math.sin(theta)*3.8):Math.abs(phase)*3.3
      const feet=Math.max(p.head+h+3,p.y(y0))
      const rise=drift+(u.range<100?4:2)*attack
      const angle=u.face*(phase*.048+attack*.15-brace*.1)
      const lunge=(u.range<100?8:-2)*attack-3*brace
      const target=b.pvp?(u.side?'#ff5746':'#67cfff'):u.side?'#ff5c42':'#6df260'
      this.actors.push({u,img,size,w,h,x,feet,angle,lunge,rise,target,focus:u.uid===focus,phase,walk})
    }
    this.actors.sort((a,b)=>a.feet-b.feet+(a.u.fly-b.u.fly)*9)
  }
  ambience(t){
    if(this.low)return
    const {b,p,motes}=this,{ctx:c}=p
    c.save()
    const snowy=b.field==='tundra',fire=b.field==='ember'||b.weather===2,wind=b.weather===1
    for(const m of motes){
      const drift=Math.sin(t*1.1+m.phase)
      const x=(m.x+t*m.z*(wind?118:9)+drift*12+420)%420
      const y=(m.y*p.height+t*m.z*(snowy?26:fire?-38:12)+p.height*12)%p.height
      if(y<p.head||y>p.deck)continue
      const r=m.z*1.66
      c.globalAlpha=.45+.31*Math.sin(t*2+m.phase)
      if(snowy)oval(c,x,y,r*1.1,r*1.1,'#fff')
      else if(fire)spark(c,x,y,r*.95,r*2.3,'#ffed73')
      else if(wind)beam(c,x,y,x+19,y-4,'#ffffe6',1.3)
      else if(m.phase>3.6)spark(c,x,y,r*1.2,r*1.4,'#fff797')
      else{
        c.save();c.translate(x,y);c.rotate(m.phase+t*1.4)
        oval(c,0,0,r*2.1,r*.85,'#86bc36');c.restore()
      }
    }
    c.restore()
  }
  ground(a,t){
    const {b,p}=this,{ctx:c}=p
    const {u,x,feet:y,w,focus}=a
    const elite=u.type==='h'||u.type==='d'||u.boss
    oval(c,x,y,w*.39,w*.115,floorColors[b.field]||'#19213f66')
    if(elite||b.pvp||focus||u.type==='c'){
      const color=u.side?'#fa6848':'#48cdff'
      const size=w*.48+1
      oval(c,x,y,size,size*.32,color+'40','#3925149e',3.4)
      oval(c,x,y,size,size*.32,null,color,1.7)
      if(elite){
        c.save();c.translate(x,y);c.scale(1,.33)
        c.rotate(this.low?0:t*(u.side?-1.4:1.4));c.setLineDash([5,5])
        oval(c,0,0,size+4,size+4,null,u.side?'#ffad83':'#ffef9b',2.4);c.restore()
      }
    }
    if(a.walk&&!this.low&&!u.fly&&a.phase>.48){
      const z=(a.phase-.48)*6
      oval(c,x-6*u.face,y+2,z+1,z*.63,'#fff5ce88')
      oval(c,x+5*u.face,y-2,z*.85,z*.63,'#fcf2c181')
    }
  }
  sprite(a,time){
    const {p,b,low}=this,{ctx:c}=p
    const {u,x,w,h,feet,rise,angle,lunge,img,size}=a
    const y=feet-rise
    if(u.type==='c')this.cart(x,y,w,h)
    c.save()
    const appear=fade((b.clock-u.spawn)/.16)
    c.globalAlpha=low||!u.spawn?1:.57+.43*appear
    c.translate(x+u.face*lunge,y)
    c.rotate(angle)
    c.scale(u.type==='m'?-u.face:u.face,1)
    // 素材未载入时仍可通过阵营和生命条识别目标。
    if(img.complete&&img.naturalWidth)c.drawImage(img,-w/2,-h,w,h)
    else{
      oval(c,0,-h*.45,w*.35,h*.37,u.side?'#b34434':'#24528d','#ffdf72',2)
      outlinedText(c,u.name?.[0]||'?',0,-h*.5,15)
    }
    if(!low&&u.hit>.085){
      c.globalCompositeOperation='screen';c.globalAlpha=.46
      if(img.naturalWidth)c.drawImage(img,-w/2,-h,w,h)
    }
    c.restore()
    if(u.barrier>0){
      const t=low?0:Math.sin(time*4.3+u.uid)*.025
      const r=size*(.51+t)
      oval(c,x,y-h*.52,r,r*1.04,'#85d6f526','#b5f8ff',1.8)
      c.beginPath();c.arc(x,y-h*.52,r*.91,3.5,4.45);c.lineWidth=2;c.strokeStyle='#fffde0';c.stroke()
    }
    if(u.frozen>0){
      c.save();c.translate(x,y-h*.45)
      c.beginPath()
      for(let i=0;i<6;i++){c.lineTo(Math.cos(i*TAU/6)*w*.56,Math.sin(i*TAU/6)*h*.63)}
      c.closePath();c.fillStyle='#42cfff77';c.fill();c.strokeStyle='#ecfeff';c.lineWidth=1.75;c.stroke()
      spark(c,0,-h*.37,5,9,'#c1f7ff');c.restore()
    }
    if(u.burn>0){
      for(let i=0;i<3;i++){
        const height=low?6:7+Math.sin(time*19+i)*3
        const xx=x+(i-1)*w*.22
        spark(c,xx,y-6,5.5,height*1.8,'#ff6913');spark(c,xx,y-5,3.3,height,'#fff059')
      }
    }
    if(u.stun>0){
      for(let i=0;i<3;i++){
        const a=i*TAU/3+(low?0:time*3.25)
        spark(c,x+Math.cos(a)*w*.35,y-h+Math.sin(a)*4,4,6,'#ffec49')
      }
    }
    if(b.banners[u.side]>b.clock){
      spark(c,x+w*.32,y-h*.73,3.7,6.7,'#ffad0d')
    }
  }
  cart(x,y,w,h){
    const {ctx:c}=this.p
    c.save();c.translate(x,y)
    round(c,-w*.46,-h*.24,w*.92,h*.19,4,'#9f5125','#5d2b19',2)
    for(const d of [-1,1]){
      oval(c,d*w*.28,-4,w*.108,w*.108,'#935627','#43241a',1.6)
      oval(c,d*w*.28,-4,2.5,2.5,'#fbd043')
    }
    c.restore()
  }
  health(a,t){
    const {u,x,w,h,feet,rise,target,focus}=a,{p,b,low}=this,{ctx:c}=p
    const hero=u.type==='h'||u.type==='d',large=hero||u.boss||u.type==='c'
    if(!focus&&!large&&b.units.length>30&&u.hp===u.max&&!b.pvp)return
    const width=large?(u.boss?70:46):clamp(w*.72,21,31)
    const height=large?6:4
    const yy=Math.max(p.head+1,feet-rise-h-height-2)
    const left=x-width/2
    round(c,left,yy,width,height,height/2,'#442521','#482618',1.5)
    const fill=fade(u.hp/u.max)*(width-1)
    round(c,left+.5,yy+.45,fill,height-.9,height/2,target)
    round(c,left+1,yy+.25,Math.max(.01,fill-1),1.5,.7,'#ffffff77')
    if(u.barrier>0)round(c,left,yy-2,width*fade(u.barrier/u.max),2,1,'#9feeff')
    if(focus){
      const y=feet-rise-h*.54,r=Math.max(h,w)*.54+3
      c.save()
      c.translate(x,y);c.rotate(low?0:Math.sin(t*5)*.12)
      for(let i=0;i<4;i++){
        c.rotate(TAU/4)
        c.beginPath()
        c.moveTo(-r*.62,-r*.42);c.lineTo(-r*.94,0);c.lineTo(-r*.62,r*.42)
        c.lineJoin='round';c.lineWidth=4.2;c.strokeStyle='#711c14';c.stroke()
        c.lineWidth=2.4;c.strokeStyle='#fff089';c.stroke()
      }
      c.restore()
      const ay=Math.max(p.head+12,yy-8)
      outlinedText(c,'集火',x,ay,11,'#fff782','#7f240d')
    }
  }
}
